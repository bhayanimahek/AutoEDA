from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers.eda import router as eda_router

app = FastAPI(title="AutoEDA", description="Automated Exploratory Data Analysis API")

# Enable CORS for all origins (for local development)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include the EDA router with prefix "/api"
app.include_router(eda_router, prefix="/api")

@app.get("/")
async def root():
    return {"status": "AutoEDA backend running"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
