<#
Set-Active-CPUCores-Colors-SystemMonitorII.ps1

FOR USERS OF THE "SYSTEM MONITOR II" DESKTOP GADGET. It does two things, in one run:

  1. SHOWS ALL YOUR CPU CORES. The gadget's per-core bars are switched on for
     every core this computer really has, and the extra ones are hidden. No more
     ticking boxes one by one, and no "the number of logical cores of your CPU
     has changed" warning after moving your settings to another computer.

  2. COLOURS THE CORE BARS AS ONE SMOOTH GRADIENT (green through yellow, orange
     and red to violet), spread evenly over however many cores you have: 4, 12,
     28 or 64.

Nothing is installed. It only edits the gadget's own settings file, and you can
preview the result first with -Preview.

----------------------------------------------------------------------------
Details

It edits the gadget host's settings.ini in place.

  - Core 1 gets the first colour of the gradient, the last core gets the last
    colour, and the cores in between are spaced evenly (fewer cores = bigger
    steps between neighbours).
  - A computer with fewer than 12 cores is treated as if it had 12, so its few
    cores get neighbouring colours from the start of the gradient instead of
    the two far ends side by side.
  - Core slots above the real core count run back down the same gradient (and
    up again, and so on), so a settings.ini carried to a computer with more
    cores still looks tidy, but visibly "folds back".
  - Every core this computer really has is un-hidden (number and bar), the
    slots above that are hidden, and the core count the gadget remembers is
    set to this computer's.

Run it after settings.ini has been copied into place. The gadget program is
closed while the file is changed (it would overwrite the change otherwise) and
started again afterwards if it had been running.

Examples
  .\Set-Active-CPUCores-Colors-SystemMonitorII.ps1                 this computer, default settings.ini
  .\Set-Active-CPUCores-Colors-SystemMonitorII.ps1 -Preview        only show what would be written
  .\Set-Active-CPUCores-Colors-SystemMonitorII.ps1 -Cores 24       pretend the computer has 24 cores
  .\Set-Active-CPUCores-Colors-SystemMonitorII.ps1 -Path D:\x\settings.ini
#>
param(
    [string]$Path = (Join-Path $env:LOCALAPPDATA 'Microsoft\Windows Sidebar\Settings.ini'),
    [int]$Cores = 0,
    [switch]$Preview
)

$ErrorActionPreference = 'Stop'

# The gradient as tuned on 2026-11-28 for 28 cores (green -> yellow -> orange -> red -> magenta -> violet).
# The two darkest colours of the original 28 (5824D1, 4314DE) are left out: they were hard to read
# on the gadget's dark background, so the gradient now ends on the lighter violet 7219E5.
$Template = @(
    '40FFB9','54FF98','2EF276','3CF52F','57F01F','ABF21D','C1F222',
    'D4E823','E8E81E','EEC521','E6A819','DE9426','E47227','EE6428',
    'EB441A','E01D1D','E01B50','EB1C7D','F216A9','F013E9','D512E3',
    'B30FD4','A917E8','9A1BFA','7A1CE6','7219E5'
)
$MaxSlots     = 64      # System Monitor II keeps colours for up to 64 cores
$MinimumSpread = 12     # never squeeze the whole gradient into fewer cores than this
$CustomColour = '18'    # value of the gadget's colour list that means "custom colour"

# System Monitor II shows ONE processor (socket) at a time and counts the
# logical cores of that processor. A normal PC has one socket, so that is all
# its cores; a virtual machine is often set up as several sockets (for example
# 4 virtual CPUs = 2 sockets x 2 cores), and the gadget then shows 2 cores.
$Sockets = 1
if ($Cores -le 0) {
    try {
        $processors = @(Get-CimInstance -ClassName Win32_Processor)
        $Sockets = $processors.Count
        $Cores = [int]$processors[0].NumberOfLogicalProcessors
    }
    catch { $Cores = 0 }
    if ($Cores -le 0) { $Cores = [Environment]::ProcessorCount; $Sockets = 1 }
}
if ($Cores -lt 1) { throw 'Could not find the number of logical processors.' }
if (-not (Test-Path -LiteralPath $Path)) { throw "settings.ini not found: $Path" }

# Colour at a position between 0 (first template colour) and 1 (last one).
function Get-GradientColour([double]$Position) {
    $last = $Template.Count - 1
    $x = $Position * $last
    $lo = [int][Math]::Floor($x)
    if ($lo -ge $last) { return $Template[$last] }
    $share = $x - $lo
    $a = $Template[$lo]
    $b = $Template[$lo + 1]
    $hex = ''
    foreach ($offset in 0, 2, 4) {
        $va = [Convert]::ToInt32($a.Substring($offset, 2), 16)
        $vb = [Convert]::ToInt32($b.Substring($offset, 2), 16)
        $v = [int][Math]::Round($va + ($vb - $va) * $share)
        $hex += $v.ToString('X2')
    }
    return $hex
}

# Colour for every core slot 1..64. The gradient runs over $Spread slots and
# then back down again (and up again, and so on).
$Spread = [Math]::Max($Cores, $MinimumSpread)
$Colours = @{}
for ($slot = 1; $slot -le $MaxSlots; $slot++) {
    $period = 2 * ($Spread - 1)
    $index = ($slot - 1) % $period
    if ($index -ge $Spread) { $index = $period - $index }      # past the last slot: run back down
    $Colours[$slot] = Get-GradientColour ($index / ($Spread - 1))
}

Write-Host "Logical processors per processor (socket): $Cores   (gradient spread over $Spread)"
if ($Sockets -gt 1) {
    Write-Host "This computer reports $Sockets processors (sockets). System Monitor II shows one at a time, $Cores cores each."
}
Write-Host "Settings file:      $Path"
Write-Host ('Colours for cores 1..{0}: {1}' -f $Cores, ((1..$Cores | ForEach-Object { '#' + $Colours[$_] }) -join ' '))

if ($Preview) {
    Write-Host 'Preview only - nothing was changed.'
    return
}

# The host rewrites settings.ini when it closes, so it must not be running.
$wasRunning = $false
$running = Get-Process -Name sidebar -ErrorAction SilentlyContinue
if ($running) {
    $wasRunning = $true
    $sidebarExe = ($running | Select-Object -First 1).Path
    Write-Host 'Closing the gadget program...'
    $running | Stop-Process -Force
    Start-Sleep -Seconds 2
}

# settings.ini is UTF-16 (little endian, with a byte order mark) and uses CRLF line ends.
$encoding = New-Object System.Text.UnicodeEncoding($false, $true)
$text = [System.IO.File]::ReadAllText($Path, $encoding)

# Cut the file into its [Section ...] blocks and change only System Monitor II's.
$blocks = [regex]::Split($text, '(?m)(?=^\[)')
$changedSections = 0
$changedValues = 0
for ($i = 0; $i -lt $blocks.Count; $i++) {
    $block = $blocks[$i]
    if ($block -notmatch '(?im)^PrivateSetting_GadgetName="[^"]*SystemMonitorII\.gadget"') { continue }
    $changedSections++
    for ($slot = 1; $slot -le $MaxSlots; $slot++) {
        $colourLine = '(?m)^Core' + $slot + 'col="[^"]*"'
        if ($block -match $colourLine) {
            $block = $block -replace $colourLine, ('Core' + $slot + 'col="%23' + $Colours[$slot] + '"')
            $changedValues++
        }
        $selectLine = '(?m)^sCore' + $slot + 'ColorSelect="[^"]*"'
        if ($block -match $selectLine) {
            $block = $block -replace $selectLine, ('sCore' + $slot + 'ColorSelect="' + $CustomColour + '"')
        }
        # show the cores this computer has, hide the slots above them
        if ($slot -le $Cores) { $hidden = 'false' } else { $hidden = 'true' }
        $block = $block -replace ('(?m)^Core' + $slot + 'hide="[^"]*"'), ('Core' + $slot + 'hide="' + $hidden + '"')
        $block = $block -replace ('(?m)^Corehide' + $slot + 'bar="[^"]*"'), ('Corehide' + $slot + 'bar="' + $hidden + '"')
    }
    # the core count the gadget compares with at start-up
    $block = $block -replace '(?m)^SavedCPULogicalCores="[^"]*"', ('SavedCPULogicalCores="' + $Cores + '"')
    $blocks[$i] = $block
}

if ($changedSections -eq 0) {
    Write-Warning 'No System Monitor II entry was found in settings.ini - nothing was changed.'
}
else {
    [System.IO.File]::WriteAllText($Path, ($blocks -join ''), $encoding)
    Write-Host "Updated $changedValues core colours in $changedSections System Monitor II entr$(if ($changedSections -eq 1) { 'y' } else { 'ies' })."
    Write-Host "Cores 1..$Cores are shown; the remembered core count is set to $Cores."
}

if ($wasRunning -and $sidebarExe) {
    Write-Host 'Starting the gadget program again...'
    Start-Process -FilePath $sidebarExe -ArgumentList '/showGadgets'
}
