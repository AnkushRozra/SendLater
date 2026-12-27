# Registers a Windows scheduled task that starts sendlater when you log in,
# and restarts it if it crashes. Run once: powershell -ExecutionPolicy Bypass -File scripts\install-startup.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$taskName = 'sendlater'

$action = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument "`"$root\scripts\run-hidden.vbs`"" -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings `
  -Description 'Scheduled WhatsApp message sender' -Force | Out-Null
Write-Host "Installed. sendlater will start automatically at login. Start it now with: Start-ScheduledTask $taskName"
