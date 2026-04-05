$url = 'https://fxcidwujhqkqbcyxdsvn.supabase.co'
$anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ4Y2lkd3VqaHFrcWJjeXhkc3ZuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQyMjU3OTksImV4cCI6MjA4OTgwMTc5OX0.2LX61FmnjNfM3Ri5T4mpHAXebLPSy4l2tjDH-kGZtnI'
$publishableKey = 'sb_publishable_BgH3xAC8LbIwP0qTiITy2Q_-gAw89rJ'

function Test-SignUp($label, $key, $email) {
    Write-Host ""
    Write-Host "=== $label ==="
    $body = @{ email = $email; password = 'Test123456!' } | ConvertTo-Json
    try {
        $response = Invoke-RestMethod `
            -Uri "$url/auth/v1/signup" `
            -Method POST `
            -Headers @{ 'apikey' = $key; 'Content-Type' = 'application/json' } `
            -Body $body `
            -ErrorAction Stop
        Write-Host "OK - id:" $response.id
        Write-Host ($response | ConvertTo-Json -Depth 3)
        return $true
    } catch {
        $statusCode = $_.Exception.Response.StatusCode.value__
        Write-Host "ERROR HTTP $statusCode : " $_.Exception.Message
        try {
            $stream = $_.Exception.Response.GetResponseStream()
            $reader = [System.IO.StreamReader]::new($stream)
            $errBody = $reader.ReadToEnd()
            Write-Host "Body: $errBody"
        } catch {}
        return $false
    }
}

Write-Host "*** PROBANDO ANON KEY ACTUAL (JWT) ***"
$r1 = Test-SignUp "Intento 1 - ANON KEY" $anonKey "testmoni_a1@mailinator.com"
if (-not $r1) { $r1 = Test-SignUp "Intento 2 - ANON KEY" $anonKey "testmoni_a2@mailinator.com" }
if (-not $r1) { $r1 = Test-SignUp "Intento 3 - ANON KEY" $anonKey "testmoni_a3@mailinator.com" }

Write-Host ""
Write-Host "*** PROBANDO PUBLISHABLE KEY NUEVA ***"
$r2 = Test-SignUp "Intento 1 - PUBLISHABLE KEY" $publishableKey "testmoni_p1@mailinator.com"
if (-not $r2) { $r2 = Test-SignUp "Intento 2 - PUBLISHABLE KEY" $publishableKey "testmoni_p2@mailinator.com" }

Write-Host ""
Write-Host "=== RESUMEN ==="
Write-Host "ANON KEY funciona: $r1"
Write-Host "PUBLISHABLE KEY funciona: $r2"
