#requires -Version 7.4
$ErrorActionPreference = 'Stop'
$schema = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'analysis.schema.json') -Raw -Encoding utf8
$cases = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'cases.json') -Raw -Encoding utf8 | ConvertFrom-Json -AsHashtable
$api = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'api-examples.json') -Raw -Encoding utf8 | ConvertFrom-Json -AsHashtable

function Test-Analysis($analysis, [string]$source) {
    $json = ConvertTo-Json -InputObject $analysis -Depth 12 -Compress
    if (-not (Test-Json -Json $json -Schema $schema -ErrorAction SilentlyContinue)) { return $false }
    foreach ($key in $analysis.fields.Keys) {
        $field = $analysis.fields[$key]
        if (($field.status -eq 'missing') -ne ($key -cin $analysis.missingFields)) { return $false }
        if ($null -ne $field.evidenceText -and -not $source.Contains($field.evidenceText)) { return $false }
    }
    return $true
}

foreach ($case in $cases) {
    if (-not (Test-Analysis $case.expected $case.inquiryText)) { throw "Invalid fixture $($case.id)" }
    Write-Output "PASS $($case.id)"
}

function Assert-Rejected([string]$name, [scriptblock]$edit) {
    $candidate = $cases[0].expected | ConvertTo-Json -Depth 12 | ConvertFrom-Json -AsHashtable
    & $edit $candidate
    if (Test-Analysis $candidate $cases[0].inquiryText) { throw "Invalid example accepted: $name" }
    Write-Output "PASS rejected $name"
}

Assert-Rejected 'invented evidence' { param($a) $a.fields.quantity.evidenceText = 'Unquoted evidence.' }
Assert-Rejected 'zero quantity' { param($a) $a.fields.quantity.value = 0 }
Assert-Rejected 'missing with a value' { param($a) $a.fields.quantity.status = 'missing'; $a.missingFields = @('quantity') }
Assert-Rejected 'invalid status' { param($a) $a.fields.paymentTerms.status = 'ok' }
Assert-Rejected 'omitted field' { param($a) $a.fields.Remove('destination') }
Assert-Rejected 'inconsistent missing list' { param($a) $a.missingFields = @('product') }

$analysis, $create, $list, $detail, $update, $stale, $reply, $transfer = $api.steps
if (-not (Test-Analysis $analysis.response $analysis.body.inquiryText)) { throw 'Invalid API analysis example' }
if ($create.body.fields.quantity.value -ne 1200 -or $detail.response.fields.quantity.value -ne 1200 -or
    $create.body.Contains('inquiryText') -or $detail.response.id -ne $list.response.items[0].id -or
    $stale.http -ne 409 -or $stale.body.version -ne $update.body.version -or
    $update.response.version -ne ($update.body.version + 1) -or
    $reply.response.version -ne $update.response.version -or
    $transfer.handoff.version -ne $update.response.version -or
    $transfer.handoff.inquiryId -ne $update.response.id -or
    $transfer.handoff.quantity -ne $update.body.fields.quantity.value -or
    $transfer.handoff.quantity -ne $update.response.fields.quantity.value -or
    $transfer.handoff.unit -cne $update.response.fields.quantity.unit) { throw 'Inconsistent revision examples' }
Write-Output 'PASS confirmed revisions and quote handoff examples'
