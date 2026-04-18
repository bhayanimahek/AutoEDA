from fastapi import APIRouter, File, UploadFile, HTTPException, BackgroundTasks
from pydantic import BaseModel
from typing import Dict, Any
import time
import traceback
import uuid

# Import all EDA services
from services import loader, profiler, target_detector, missing_analysis
from services import univariate, multivariate, outliers, datetime_handler, insights, data_validity
from services.utils import make_json_serializable

router = APIRouter()

# Job store for tracking EDA jobs
JOB_STORE = {}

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
            "error": None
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
        "error": job["error"]
    }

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
