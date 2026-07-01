$base = "C:\Users\mercury\Desktop\zZQQdyNd1\postman\collections\Vehicle Service Collection"

$files = @(
  @{ name = "Get all vehicles.request.yaml"; status = 200; orderVal = "5000" },
  @{ name = "Create a vehicle.request.yaml"; status = 201; orderVal = "1000" },
  @{ name = "Retrieve a vehicle.request.yaml"; status = 200; orderVal = "2000" },
  @{ name = "Delete a vehicle.request.yaml"; status = 200; orderVal = "4000" },
  @{ name = "Update a collection.request.yaml"; status = 200; orderVal = "3000" }
)

foreach ($f in $files) {
  $path = Join-Path $base $f.name
  $content = [System.IO.File]::ReadAllText($path)
  $s = $f.status
  $o = $f.orderVal
  $insert = "tests:`r`n  - name: 'Status code is $s'`r`n    script: |-`r`n      pm.test(`"Status code is $s`", function () {`r`n        pm.response.to.have.status($s);`r`n      });`r`n"
  $pattern = "order: $o`r`n"
  $replacement = $insert + "order: $o`r`n"
  $newContent = $content -replace [regex]::Escape($pattern), $replacement
  [System.IO.File]::WriteAllText($path, $newContent)
  Write-Output "Updated: $($f.name)"
}
