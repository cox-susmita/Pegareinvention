# Install Playwright MCP server tools (Windows PowerShell v5.1)
# This script prepares the Playwright test environment for the project.

$here = Split-Path -Parent $MyInvocation.MyCommand.Definition
Push-Location $here\..\tests\playwright

Write-Host "Installing npm dependencies for Playwright..."
if (-not (Test-Path package.json)) {
    Write-Host "package.json not found in tests/playwright. Create one first or run 'npm init -y'" -ForegroundColor Yellow
}

Write-Host "Running npm install..."
npm install

Write-Host "Installing Playwright browsers..."
npx playwright install

Write-Host "Playwright MCP install complete. Run 'npm run test' from tests/playwright to execute tests."
Pop-Location
