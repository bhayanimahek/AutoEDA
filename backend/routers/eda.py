from fastapi import APIRouter, File, UploadFile, HTTPException, BackgroundTasks, Response
from pydantic import BaseModel
from typing import Dict, Any
import time
import traceback
import uuid
from datetime import datetime
from io import BytesIO

# Import all EDA services
from services import loader, profiler, target_detector, missing_analysis
from services import univariate, multivariate, outliers, datetime_handler, insights, data_validity
from services.utils import make_json_serializable

router = APIRouter()

# Job store for tracking EDA jobs
JOB_STORE = {}


def generate_markdown_report(sections: dict, filename: str) -> str:
    overview = sections.get("overview", {}) or {}
    target = sections.get("target", {}) or {}
    missing = sections.get("missing", {}) or {}
    correlations = sections.get("correlations", {}) or {}
    outliers = sections.get("outliers", {}) or {}
    validity = sections.get("validity", {}) or {}

    lines = []
    lines.append(f"# AutoEDA Report — {filename}")
    lines.append(f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M')}\n")

    lines.append("## Dataset Overview")
    shape = overview.get("shape", [0, 0])
    lines.append(f"- **Rows:** {shape[0]:,}")
    lines.append(f"- **Columns:** {shape[1]}")
    lines.append(f"- **Duplicates:** {overview.get('duplicate_count', overview.get('duplicate_rows', 0))}")
    lines.append(f"- **Memory:** {overview.get('memory_mb', 0)} MB\n")

    lines.append("## Target Variable")
    lines.append(f"- **Suggested Target:** {target.get('suggested_target', 'Not detected')}")
    lines.append(f"- **Task Type:** {target.get('task_type', 'unknown')}")
    lines.append(f"- **Confidence:** {target.get('confidence', 'low')}\n")

    lines.append("## Column Information")
    lines.append("| Column | Type | Non-Null | Null % | Unique |")
    lines.append("|--------|------|----------|--------|--------|")
    for row in overview.get("info_rows", []):
        lines.append(f"| {row.get('column', '')} | {row.get('dtype', '')} | {row.get('non_null_count', 0)} | {row.get('null_pct', 0)}% | {row.get('unique_count', 0)} |")
    lines.append("")

    lines.append("## Statistical Summary")
    describe = overview.get("describe", {}) or {}
    if describe:
        cols = list(describe.keys())
        stats_rows = ["count", "mean", "std", "min", "25%", "50%", "75%", "max"]
        lines.append("| Stat | " + " | ".join(cols) + " |")
        lines.append("|------|" + "|".join(["---"] * len(cols)) + "|")
        for stat_name in stats_rows:
            row_vals = [str(round(float(describe[c].get(stat_name, 0)), 3)) for c in cols]
            lines.append(f"| {stat_name} | " + " | ".join(row_vals) + " |")
    lines.append("")

    lines.append("## Missing Values")
    lines.append(f"- Total missing: {missing.get('total_missing_pct', 0)}% of all cells")
    for col, info in (missing.get("per_column", {}) or {}).items():
        lines.append(f"- **{col}**: {info.get('count', 0)} missing ({info.get('pct', 0)}%) — {info.get('recommendation', '')}")
    lines.append("")

    lines.append("## Outlier Detection")
    lines.append("- Method: Isolation Forest (PyOD)")
    lines.append(f"- Outliers found: {outliers.get('outlier_count', 0)} rows ({float(outliers.get('outlier_pct', 0)):.1f}%)")
    lines.append("")

    lines.append("## Top Correlations")
    for pair in (correlations.get("top_pairs", []) or [])[:10]:
        lines.append(f"- {pair.get('col1', '')} × {pair.get('col2', '')}: {float(pair.get('correlation', 0)):.3f}")
    lines.append("")

    lines.append("## Data Validity Issues")
    for check in (validity.get("checks", []) or []):
        severity = check.get("severity", "low")
        icon = "🔴" if severity == "high" else "🟡" if severity == "medium" else "🟢"
        lines.append(f"- {icon} **{check.get('column', 'ALL')}**: {check.get('issue', '')}")
        lines.append(f"  - Action: {check.get('action', '')}")

    return "\n".join(lines)


def generate_pdf_report(sections: dict, filename: str) -> bytes:
    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
    except Exception as exc:
        raise RuntimeError("reportlab is required for PDF export. Install with: pip install reportlab --break-system-packages") from exc

    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4)
    styles = getSampleStyleSheet()
    elements = []

    header_bg = colors.HexColor("#1e3a5f")
    alt_row = colors.HexColor("#f3f4f6")

    overview = sections.get("overview", {}) or {}
    target = sections.get("target", {}) or {}
    missing = sections.get("missing", {}) or {}
    correlations = sections.get("correlations", {}) or {}
    outliers = sections.get("outliers", {}) or {}
    validity = sections.get("validity", {}) or {}

    elements.append(Paragraph("AutoEDA Report", styles["Title"]))
    elements.append(Spacer(1, 8))
    elements.append(Paragraph(f"File: {filename}", styles["Normal"]))
    elements.append(Paragraph(f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M')}", styles["Normal"]))
    elements.append(Spacer(1, 14))

    shape = overview.get("shape", [0, 0])
    overview_table = Table([
        ["Metric", "Value"],
        ["Rows", f"{shape[0]:,}"],
        ["Columns", str(shape[1])],
        ["Duplicates", str(overview.get("duplicate_count", overview.get("duplicate_rows", 0)))],
        ["Memory (MB)", str(overview.get("memory_mb", 0))],
        ["Target", str(target.get("suggested_target", "Not detected"))],
    ])
    overview_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), header_bg),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, alt_row]),
    ]))
    elements.append(Paragraph("Section 1: Overview Stats", styles["Heading2"]))
    elements.append(overview_table)
    elements.append(Spacer(1, 12))

    info_rows = overview.get("info_rows", []) or []
    info_data = [["Column", "Non-Null", "Null", "Null %", "Dtype", "Unique"]]
    for row in info_rows:
        info_data.append([
            str(row.get("column", "")),
            str(row.get("non_null_count", 0)),
            str(row.get("null_count", 0)),
            f"{row.get('null_pct', 0)}%",
            str(row.get("dtype", "")),
            str(row.get("unique_count", 0)),
        ])
    info_table = Table(info_data)
    info_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), header_bg),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, alt_row]),
    ]))
    elements.append(Paragraph("Section 2: Column Information", styles["Heading2"]))
    elements.append(info_table)
    elements.append(Spacer(1, 12))

    describe = overview.get("describe", {}) or {}
    if describe:
        cols = list(describe.keys())
        stats_rows = ["count", "mean", "std", "min", "25%", "50%", "75%", "max"]
        desc_data = [["Stat"] + cols]
        for stat_name in stats_rows:
            desc_data.append([stat_name] + [str(round(float(describe[c].get(stat_name, 0)), 3)) for c in cols])
        desc_table = Table(desc_data)
        desc_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), header_bg),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, alt_row]),
        ]))
        elements.append(Paragraph("Section 3: Statistical Summary", styles["Heading2"]))
        elements.append(desc_table)
        elements.append(Spacer(1, 12))

    missing_rows = [["Column", "Missing Count", "Missing %", "Recommendation"]]
    for col, info in (missing.get("per_column", {}) or {}).items():
        missing_rows.append([str(col), str(info.get("count", 0)), f"{info.get('pct', 0)}%", str(info.get("recommendation", ""))])
    if len(missing_rows) == 1:
        missing_rows.append(["-", "0", "0%", "No missing values"])
    missing_table = Table(missing_rows)
    missing_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), header_bg),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, alt_row]),
    ]))
    elements.append(Paragraph("Section 4: Missing Values", styles["Heading2"]))
    elements.append(missing_table)
    elements.append(Spacer(1, 12))

    elements.append(Paragraph("Section 5: Top Correlations", styles["Heading2"]))
    for pair in (correlations.get("top_pairs", []) or [])[:10]:
        elements.append(Paragraph(f"- {pair.get('col1', '')} × {pair.get('col2', '')}: {float(pair.get('correlation', 0)):.3f}", styles["Normal"]))
    elements.append(Spacer(1, 10))

    elements.append(Paragraph("Section 6: Outlier Summary", styles["Heading2"]))
    elements.append(Paragraph(f"Outliers: {outliers.get('outlier_count', 0)} ({float(outliers.get('outlier_pct', 0)):.1f}%)", styles["Normal"]))
    elements.append(Spacer(1, 10))

    elements.append(Paragraph("Section 7: Data Validity Issues", styles["Heading2"]))
    checks = validity.get("checks", []) or []
    if not checks:
        elements.append(Paragraph("No data validity issues detected.", styles["Normal"]))
    for check in checks:
        elements.append(Paragraph(f"- [{check.get('severity', 'low').upper()}] {check.get('column', 'ALL')}: {check.get('issue', '')}", styles["Normal"]))
        elements.append(Paragraph(f"  Action: {check.get('action', '')}", styles["Normal"]))

    doc.build(elements)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes

def run_eda(job_id: str, filename: str, contents: bytes):
    """
    Background function to run EDA analysis with progress tracking
    """
    try:
        # Update job status to running
        JOB_STORE[job_id]["status"] = "running"
        
        # Step 1: Load file (progress=5)
        try:
            df = loader.load_file(filename, contents)
            
            # Edge case: Check for empty DataFrame
            if len(df) == 0:
                JOB_STORE[job_id]["status"] = "failed"
                JOB_STORE[job_id]["error"] = "File contains no data rows"
                return
            
            # Edge case: Check for very large dataset
            if len(df) > 50000:
                JOB_STORE[job_id]["status"] = "failed"
                JOB_STORE[job_id]["error"] = "Dataset too large (max 50,000 rows)"
                return
            
            JOB_STORE[job_id]["progress"] = 5
        except Exception as e:
            JOB_STORE[job_id]["status"] = "failed"
            JOB_STORE[job_id]["error"] = f"Failed to load file: {str(e)}"
            return
        
        # Step 2: Profile dataframe (progress=15)
        try:
            # 2. Profile dataframe
            overview = profiler.profile_dataframe(df)
            JOB_STORE[job_id]["sections"]["overview"] = make_json_serializable(overview)
            JOB_STORE[job_id]["progress"] = 15
        except Exception as e:
            JOB_STORE[job_id]["sections"]["overview"] = {"error": f"Overview analysis failed: {str(e)}"}
            JOB_STORE[job_id]["progress"] = 15
        
        # Step 3: Detect target variable (progress=20)
        target_info = {}
        try:
            target_info = target_detector.detect_target(df, overview["columns"])
            JOB_STORE[job_id]["sections"]["target"] = make_json_serializable(target_info)
            JOB_STORE[job_id]["progress"] = 20
        except Exception as e:
            JOB_STORE[job_id]["sections"]["target"] = {"error": f"Target detection failed: {str(e)}"}
            JOB_STORE[job_id]["progress"] = 20
        
        # Step 4: Analyze missing values (progress=30)
        try:
            missing = missing_analysis.analyze_missing(df, overview["columns"])
            JOB_STORE[job_id]["sections"]["missing"] = make_json_serializable(missing)
            JOB_STORE[job_id]["progress"] = 30
        except Exception as e:
            JOB_STORE[job_id]["sections"]["missing"] = {"error": f"Missing values analysis failed: {str(e)}"}
            JOB_STORE[job_id]["progress"] = 30
        
        # Step 4.5: Data validity check (progress=35)
        try:
            validity = data_validity.check_data_validity(df, overview["columns"])
            JOB_STORE[job_id]["sections"]["validity"] = make_json_serializable(validity)
            JOB_STORE[job_id]["progress"] = 35
        except Exception as e:
            JOB_STORE[job_id]["sections"]["validity"] = {"error": f"Data validity check failed: {str(e)}"}
            JOB_STORE[job_id]["progress"] = 35
        
        # Step 5: Univariate analysis (progress=45)
        try:
            suggested_target = target_info.get("suggested_target") if isinstance(target_info, dict) else None
            univariate_results = univariate.analyze_univariate(df, overview["columns"], target_col=suggested_target)
            JOB_STORE[job_id]["sections"]["univariate"] = make_json_serializable(univariate_results)
            JOB_STORE[job_id]["progress"] = 45
        except Exception as e:
            JOB_STORE[job_id]["sections"]["univariate"] = {"error": f"Univariate analysis failed: {str(e)}"}
            JOB_STORE[job_id]["progress"] = 45
        
        # Step 6: Datetime analysis (progress=60)
        try:
            datetime_analysis = datetime_handler.analyze_datetime_columns(df, overview["columns"])
            JOB_STORE[job_id]["sections"]["datetime"] = make_json_serializable(datetime_analysis)
            JOB_STORE[job_id]["progress"] = 60
        except Exception as e:
            JOB_STORE[job_id]["sections"]["datetime"] = {"error": f"Datetime analysis failed: {str(e)}"}
            JOB_STORE[job_id]["progress"] = 60
        
        # Step 7: Correlations (progress=80)
        try:
            if len(df.columns) > 1:
                correlations = multivariate.compute_correlations(df, overview["columns"])
                suggested_target = target_info.get("suggested_target") if isinstance(target_info, dict) else None
                correlations["feature_vs_target"] = multivariate.compute_feature_vs_target(
                    df, overview["columns"], suggested_target
                )
                JOB_STORE[job_id]["sections"]["correlations"] = make_json_serializable(correlations)
                JOB_STORE[job_id]["progress"] = 80
            else:
                JOB_STORE[job_id]["sections"]["correlations"] = {"error": "Not enough columns for correlation analysis"}
                JOB_STORE[job_id]["progress"] = 80
        except Exception as e:
            JOB_STORE[job_id]["sections"]["correlations"] = {"error": f"Correlation analysis failed: {str(e)}"}
            JOB_STORE[job_id]["progress"] = 80
        
        # Step 8: Outliers (progress=90)
        try:
            outlier_results = outliers.detect_outliers(df)
            JOB_STORE[job_id]["sections"]["outliers"] = make_json_serializable(outlier_results)
            JOB_STORE[job_id]["progress"] = 90
        except Exception as e:
            JOB_STORE[job_id]["sections"]["outliers"] = {"error": f"Outlier detection failed: {str(e)}"}
            JOB_STORE[job_id]["progress"] = 90
        
        # Step 9: Complete (progress=100)
        JOB_STORE[job_id]["progress"] = 100
        JOB_STORE[job_id]["status"] = "complete"
        
    except Exception as e:
        # Catch-all error handler
        JOB_STORE[job_id]["status"] = "failed"
        JOB_STORE[job_id]["error"] = f"EDA analysis failed: {str(e)}"

class ChatRequest(BaseModel):
    question: str
    eda_context: Dict[str, Any]
    history: list = []

@router.post("/upload")
async def upload_file(background_tasks: BackgroundTasks, file: UploadFile = File(...)):
    """
    Upload a file and start EDA analysis as a background job
    """
    try:
        # Validate file
        if not file.filename:
            raise HTTPException(status_code=400, detail="No filename provided")
        
        # Check file extension
        allowed_extensions = {'.csv', '.xlsx', '.xls', '.json', '.parquet'}
        file_extension = file.filename.lower().split('.')[-1]
        if f'.{file_extension}' not in allowed_extensions:
            raise HTTPException(
                status_code=400, 
                detail=f"Unsupported file type. Allowed types: {', '.join(allowed_extensions)}"
            )
        
        # Read file bytes
        file_content = await file.read()
        file_size = len(file_content)
        
        # Check file size (50MB limit)
        max_size_mb = 50
        max_size_bytes = max_size_mb * 1024 * 1024
        if file_size > max_size_bytes:
            raise HTTPException(
                status_code=400, 
                detail=f"File too large. Maximum size is {max_size_mb}MB."
            )
        
        # Generate unique job ID
        job_id = str(uuid.uuid4())
        
        # Initialize job in store
        JOB_STORE[job_id] = {
            "status": "queued",
            "progress": 0,
            "sections": {},
            "error": None,
            "filename": file.filename
        }
        
        # Start background task
        background_tasks.add_task(run_eda, job_id, file.filename, file_content)
        
        return {"job_id": job_id, "status": "queued"}
    
    except HTTPException:
        raise
    except Exception as e:
        error_traceback = traceback.format_exc()
        raise HTTPException(
            status_code=500, 
            detail=f"Error processing file: {str(e)}\nTraceback: {error_traceback}"
        )

@router.get("/status/{job_id}")
async def get_job_status(job_id: str):
    """
    Get the status and progress of an EDA job
    """
    if job_id not in JOB_STORE:
        raise HTTPException(status_code=404, detail="Job not found")
    
    job = JOB_STORE[job_id]
    return {
        "job_id": job_id,
        "status": job["status"],
        "progress": job["progress"],
        "sections": job["sections"],
        "error": job["error"],
        "filename": job.get("filename")
    }


@router.get("/report/markdown/{job_id}")
async def download_markdown_report(job_id: str):
    if job_id not in JOB_STORE:
        raise HTTPException(status_code=404, detail="Job not found")
    job = JOB_STORE[job_id]
    sections = job.get("sections", {}) or {}
    filename = job.get("filename", "dataset")
    md_text = generate_markdown_report(sections, filename)
    return Response(
        content=md_text,
        media_type="text/markdown",
        headers={"Content-Disposition": 'attachment; filename="eda_report.md"'}
    )


@router.get("/report/pdf/{job_id}")
async def download_pdf_report(job_id: str):
    if job_id not in JOB_STORE:
        raise HTTPException(status_code=404, detail="Job not found")
    job = JOB_STORE[job_id]
    sections = job.get("sections", {}) or {}
    filename = job.get("filename", "dataset")
    try:
        pdf_bytes = generate_pdf_report(sections, filename)
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"PDF generation failed: {str(exc)}")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="eda_report.pdf"'}
    )

@router.post("/chat")
async def chat(chat_request: ChatRequest):
    """
    Chat interface for EDA questions with AI assistance
    """
    try:
        # Validate inputs
        if not chat_request.question.strip():
            raise HTTPException(status_code=400, detail="Question cannot be empty")
        
        # Handle case where no EDA context is provided
        if not chat_request.eda_context:
            return {
                "answer": "Please upload a dataset first to get EDA analysis. I can help you interpret the results, suggest analysis approaches, and answer questions about your data once you've uploaded a file."
            }
        
        # Generate AI response
        answer = await _generate_chat_response(chat_request)
        
        return {"answer": answer}
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing chat request: {str(e)}")

async def _generate_chat_response(chat_request: ChatRequest) -> str:
    """Generate AI response for chat using Claude API."""
    try:
        # Get API key from environment
        import os
        from dotenv import load_dotenv
        load_dotenv()
        
        api_key = os.getenv("ANTHROPIC_API_KEY")
        if not api_key:
            return "Error: ANTHROPIC_API_KEY not configured."
        
        # Initialize Claude client
        client = anthropic.Anthropic(api_key=api_key)
        
        # Build system prompt
        system_prompt = """You are an expert data scientist assistant. The user has uploaded a dataset and you have access to the full EDA results. Answer questions about the data, help interpret findings, suggest next steps, and give actionable advice. Be specific - reference actual column names and numbers from the EDA. Keep answers concise but complete."""
        
        # Build EDA context summary
        eda_summary = _build_eda_summary(chat_request.eda_context)
        
        # Build messages list
        messages = []
        
        # First message: EDA context
        messages.append({
            "role": "user",
            "content": f"Here's the EDA analysis of my dataset:\n\n{eda_summary}"
        })
        
        # Add conversation history
        for msg in chat_request.history:
            messages.append({
                "role": msg["role"],
                "content": msg["content"]
            })
        
        # Add current question
        messages.append({
            "role": "user", 
            "content": chat_request.question
        })
        
        # Call Claude API
        response = client.messages.create(
            model="claude-3-5-sonnet-20241022",
            max_tokens=2000,
            system=system_prompt,
            messages=messages
        )
        
        return response.content[0].text
        
    except Exception as e:
        return f"Error generating response: {str(e)}"

def _build_eda_summary(eda_context: Dict[str, Any]) -> str:
    """Build a concise summary of EDA results for the chat context."""
    try:
        summary_parts = []
        
        # Dataset overview
        overview = eda_context.get("overview", {})
        shape = overview.get("shape", [0, 0])
        summary_parts.append(f"Dataset: {shape[0]} rows × {shape[1]} columns")
        
        # Column types summary
        columns = overview.get("columns", [])
        type_counts = {}
        for col in columns:
            col_type = col.get("classified_type", "unknown")
            type_counts[col_type] = type_counts.get(col_type, 0) + 1
        
        if type_counts:
            type_summary = ", ".join([f"{count} {col_type}" for col_type, count in type_counts.items()])
            summary_parts.append(f"Column types: {type_summary}")
        
        # Target variable
        target = eda_context.get("target", {})
        suggested_target = target.get("suggested_target")
        if suggested_target:
            task_type = target.get("task_type", "unknown")
            confidence = target.get("confidence", "low")
            summary_parts.append(f"Suggested target: {suggested_target} ({task_type}, {confidence} confidence)")
        
        # Missing values
        missing = eda_context.get("missing", {})
        total_missing_pct = missing.get("total_missing_pct", 0)
        if total_missing_pct > 0:
            summary_parts.append(f"Missing values: {total_missing_pct:.1f}% overall")
            
            # Top missing columns
            per_column = missing.get("per_column", {})
            if per_column:
                top_missing = sorted(per_column.items(), key=lambda x: x[1].get("pct", 0), reverse=True)[:3]
                missing_cols = [f"{col} ({data['pct']:.1f}%)" for col, data in top_missing]
                summary_parts.append(f"Top missing columns: {', '.join(missing_cols)}")
        
        # Correlations
        correlations = eda_context.get("correlations", {})
        top_pairs = correlations.get("top_pairs", [])[:3]
        if top_pairs:
            pair_descs = [f"{pair['col1']}-{pair['col2']}: {pair['correlation']:.3f}" for pair in top_pairs]
            summary_parts.append(f"Top correlations: {', '.join(pair_descs)}")
        
        # Outliers
        outliers = eda_context.get("outliers", {})
        outlier_count = outliers.get("outlier_count", 0)
        if outlier_count > 0:
            outlier_pct = outliers.get("outlier_pct", 0)
            summary_parts.append(f"Outliers: {outlier_count} ({outlier_pct:.1f}% of data)")
        
        # Key univariate findings
        univariate = eda_context.get("univariate", {})
        if univariate:
            # Find skewed columns
            skewed_cols = []
            high_cardinality_cols = []
            
            for col_name, col_data in univariate.items():
                if "stats" in col_data:
                    stats = col_data["stats"]
                    if "skewness" in stats and abs(stats["skewness"]) > 1:
                        skewed_cols.append(f"{col_name} ({stats['skewness']:.2f})")
                
                col_profile = next((c for c in columns if c["name"] == col_name), {})
                col_type = col_profile.get("classified_type", "")
                if col_type == "high_cardinality":
                    high_cardinality_cols.append(col_name)
            
            if skewed_cols:
                summary_parts.append(f"Highly skewed columns: {', '.join(skewed_cols[:3])}")
            if high_cardinality_cols:
                summary_parts.append(f"High cardinality columns: {', '.join(high_cardinality_cols[:3])}")
        
        return "\n".join(summary_parts)
        
    except Exception:
        return "EDA summary could not be processed."

class InsightsRequest(BaseModel):
    eda_summary: Dict[str, Any]

@router.post("/insights")
async def generate_eda_insights(request: InsightsRequest):
    """
    Generate AI-powered insights from EDA analysis results
    """
    try:
        # Validate inputs
        if not request.eda_summary:
            raise HTTPException(status_code=400, detail="EDA summary cannot be empty")
        
        # Generate insights using Claude
        insights_text = insights.generate_insights(request.eda_summary)
        
        return {"insights": insights_text}
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generating insights: {str(e)}")
