# Placeholder installer for Rally MCP server tooling and configuration
# This script creates a config placeholder and notes where to place API keys.

$here = Split-Path -Parent $MyInvocation.MyCommand.Definition
$configPath = Join-Path $here "..\config\rally_mcp_config.json"

if (-not (Test-Path $configPath)) {
    $placeholder = @{
        "rallyBaseUrl" = "https://rally.example.com"
        "apiKey" = "REPLACE_WITH_YOUR_RALLY_MCP_API_KEY"
        "projectId" = "REPLACE_WITH_PROJECT_ID"
    } | ConvertTo-Json -Depth 5

    New-Item -ItemType Directory -Path (Split-Path $configPath) -Force | Out-Null
    $placeholder | Out-File -FilePath $configPath -Encoding UTF8
    Write-Host "Created placeholder config at $configPath. Please update with real API keys and settings." -ForegroundColor Green
} else {
    Write-Host "Config already exists at $configPath. Please ensure API keys are set." -ForegroundColor Yellow
}

Write-Host "Rally MCP placeholder setup complete. Implement secure secret storage for API keys in production."