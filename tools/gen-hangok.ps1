<#
  gen-hangok.ps1
  ---------------------------------------------------------------
  Az Akasztófa játék horror hangeffektjeit szintetizálja valódi
  16-bites PCM mono .wav fájlokká az ../audio mappába.

  Futtatás a projekt gyökeréből:
    powershell -NoProfile -ExecutionPolicy Bypass -File tools/gen-hangok.ps1

  A hangok teljesen kódból generáltak (nincs külső forrás, offline,
  licenc-mentes). Bármikor lecserélhetők azonos nevű, igényesebb
  fájlokra az audio/ mappában — a játék kódja változatlan marad.
#>

$ErrorActionPreference = "Stop"
$rate = 22050
$outDir = Join-Path (Split-Path -Parent $PSScriptRoot) "audio"
if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir -Force | Out-Null }

$rng = New-Object System.Random 1337
function Noise { return ($rng.NextDouble() * 2.0 - 1.0) }
function Frac([double]$x) { return $x - [math]::Floor($x) }

# 16-bites PCM mono WAV kiírása egy double-tömbből (-1..1)
function Write-Wav {
  param([double[]]$samples, [string]$path, [int]$rate = 22050)
  $n = $samples.Length
  $dataLen = $n * 2
  $ms = New-Object System.IO.MemoryStream
  $bw = New-Object System.IO.BinaryWriter($ms)
  $enc = [System.Text.Encoding]::ASCII
  $bw.Write($enc.GetBytes("RIFF"))
  $bw.Write([int]($dataLen + 36))
  $bw.Write($enc.GetBytes("WAVE"))
  $bw.Write($enc.GetBytes("fmt "))
  $bw.Write([int]16)
  $bw.Write([int16]1)          # PCM
  $bw.Write([int16]1)          # mono
  $bw.Write([int]$rate)
  $bw.Write([int]($rate * 2))  # byte rate
  $bw.Write([int16]2)          # block align
  $bw.Write([int16]16)         # bits/sample
  $bw.Write($enc.GetBytes("data"))
  $bw.Write([int]$dataLen)
  foreach ($s in $samples) {
    $v = $s
    if ($v -gt 1.0) { $v = 1.0 } elseif ($v -lt -1.0) { $v = -1.0 }
    $bw.Write([int16][math]::Round($v * 32767.0))
  }
  $bw.Flush()
  [System.IO.File]::WriteAllBytes($path, $ms.ToArray())
  $bw.Dispose(); $ms.Dispose()
  Write-Host ("  -> {0}  ({1:N0} minta)" -f (Split-Path -Leaf $path), $n)
}

$PI2 = [math]::PI * 2.0

# Burkológörbe: gyors felfutás, lecsengés
function Env([double]$t, [double]$dur, [double]$attack, [double]$release) {
  $a = if ($attack -gt 0) { [math]::Min(1.0, $t / $attack) } else { 1.0 }
  $r = 1.0
  $relStart = $dur - $release
  if ($release -gt 0 -and $t -gt $relStart) {
    $r = [math]::Max(0.0, ($dur - $t) / $release)
  }
  return $a * $r
}

Write-Host "Akasztófa hangok generálása ($outDir):"

# 1) NYIKORGÁS — ajtó nyikorog (lassú, csúszó fűrész-hullám + flutter)
function Gen-Nyikorgas {
  $dur = 1.5; $N = [int]($rate * $dur)
  $buf = New-Object 'double[]' $N
  $phase = 0.0
  for ($i = 0; $i -lt $N; $i++) {
    $t = $i / $rate
    $freq = 95.0 + 38.0 * [math]::Sin($PI2 * 0.6 * $t) + 12.0 * [math]::Sin($PI2 * 3.3 * $t)
    $phase += $PI2 * $freq / $rate
    $saw = (Frac($phase / $PI2)) * 2.0 - 1.0
    $flutter = 0.45 + 0.55 * [math]::Abs([math]::Sin($PI2 * 6.5 * $t + [math]::Sin($PI2 * 1.4 * $t) * 3.0))
    $e = (Env $t $dur 0.04 0.4) * [math]::Exp(-0.5 * $t)
    $buf[$i] = $saw * $flutter * $e * 0.7
  }
  Write-Wav $buf (Join-Path $outDir "nyikorgas.wav") $rate
}

# 2) LÁNC — fémes lánccsörgés (gátolt zaj-lökések + felhangok)
function Gen-Lanc {
  $dur = 1.3; $N = [int]($rate * $dur)
  $buf = New-Object 'double[]' $N
  for ($i = 0; $i -lt $N; $i++) {
    $t = $i / $rate
    $g = ($t % 0.115) / 0.115
    $burst = [math]::Exp(-16.0 * $g)
    $metal = (Noise) * 0.6 + 0.4 * ([math]::Sin($PI2 * 2300 * $t) + [math]::Sin($PI2 * 3700 * $t) + [math]::Sin($PI2 * 5300 * $t)) / 3.0
    $e = [math]::Exp(-0.7 * $t) * (Env $t $dur 0.01 0.25)
    $buf[$i] = $metal * $burst * $e * 0.7
  }
  Write-Wav $buf (Join-Path $outDir "lanc.wav") $rate
}

# 3) SUTTOGÁS — leheletszerű, szótagolt szűrt zaj
function Gen-Suttogas {
  $dur = 1.7; $N = [int]($rate * $dur)
  $buf = New-Object 'double[]' $N
  $lp = 0.0
  for ($i = 0; $i -lt $N; $i++) {
    $t = $i / $rate
    $nz = Noise
    $lp = $lp + 0.45 * ($nz - $lp)         # enyhe simítás (élek tompítása)
    $band = $nz - $lp * 0.7                  # mid-band hangsúly
    $syl = [math]::Max(0.0, [math]::Sin($PI2 * 1.8 * $t))     # szótag-lüktetés
    $am = 0.25 + 0.75 * $syl
    $e = Env $t $dur 0.15 0.4
    $buf[$i] = $band * $am * $e * 0.6
  }
  Write-Wav $buf (Join-Path $outDir "suttogas.wav") $rate
}

# 4) SZÉL — huhogó, hullámzó szél (erősen aluláteresztett zaj)
function Gen-Szel {
  $dur = 1.9; $N = [int]($rate * $dur)
  $buf = New-Object 'double[]' $N
  $lp = 0.0
  for ($i = 0; $i -lt $N; $i++) {
    $t = $i / $rate
    $lp = $lp + 0.045 * ((Noise) - $lp)      # erős aluláteresztés (mély morajlás)
    $swell = 0.35 + 0.65 * (0.5 + 0.5 * [math]::Sin($PI2 * 0.5 * $t + [math]::Sin($PI2 * 0.19 * $t) * 2.2))
    $e = Env $t $dur 0.3 0.5
    $buf[$i] = $lp * 4.5 * $swell * $e
  }
  Write-Wav $buf (Join-Path $outDir "szel.wav") $rate
}

# 5) SZÍVVERÉS — mély lub-dub, ismételve
function Gen-Szivveres {
  $dur = 1.7; $N = [int]($rate * $dur)
  $buf = New-Object 'double[]' $N
  $P = 0.82
  for ($i = 0; $i -lt $N; $i++) {
    $t = $i / $rate
    $lt = $t % $P
    $s = 0.0
    $x1 = $lt
    if ($x1 -ge 0) { $s += [math]::Sin($PI2 * 52 * $x1) * [math]::Exp(-30.0 * $x1) }
    $x2 = $lt - 0.17
    if ($x2 -ge 0) { $s += 0.8 * [math]::Sin($PI2 * 46 * $x2) * [math]::Exp(-32.0 * $x2) }
    $e = Env $t $dur 0.02 0.3
    $buf[$i] = $s * $e * 0.95
  }
  Write-Wav $buf (Join-Path $outDir "szivveres.wav") $rate
}

# 6) RECCSENÉS — rövid, éles reccsenés/koppanás (fa-kötél)
function Gen-Reccsenes {
  $dur = 0.55; $N = [int]($rate * $dur)
  $buf = New-Object 'double[]' $N
  for ($i = 0; $i -lt $N; $i++) {
    $t = $i / $rate
    $env = [math]::Exp(-10.0 * $t)
    $crack = (Noise) * $env
    $tone = [math]::Sin($PI2 * 200 * $t) * [math]::Exp(-13.0 * $t)
    $buf[$i] = ($crack * 0.8 + $tone * 0.4) * 0.95
  }
  Write-Wav $buf (Join-Path $outDir "reccsenes.wav") $rate
}

# 7) SIKOLY — felszálló, disszonáns sikoly (vesztés / game over)
function Gen-Sikoly {
  $dur = 1.4; $N = [int]($rate * $dur)
  $buf = New-Object 'double[]' $N
  $phase = 0.0
  for ($i = 0; $i -lt $N; $i++) {
    $t = $i / $rate
    $f = 300.0 + 820.0 * ($t / $dur)
    $vib = 1.0 + 0.035 * [math]::Sin($PI2 * 7.5 * $t)
    $phase += $PI2 * $f * $vib / $rate
    $tone = [math]::Sin($phase) + 0.5 * [math]::Sin($phase * 1.18) + 0.3 * [math]::Sin($phase * 2.01)
    $breath = (Noise) * 0.25
    $e = Env $t $dur 0.06 0.35
    $buf[$i] = ($tone * 0.5 + $breath) * $e * 0.85
  }
  Write-Wav $buf (Join-Path $outDir "sikoly.wav") $rate
}

# 8) SIKER — kísérteties, de feloldódó akkord (győzelem)
function Gen-Siker {
  $dur = 1.8; $N = [int]($rate * $dur)
  $buf = New-Object 'double[]' $N
  for ($i = 0; $i -lt $N; $i++) {
    $t = $i / $rate
    $trem = 0.6 + 0.4 * [math]::Sin($PI2 * 5.0 * $t)
    $chord = ([math]::Sin($PI2 * 261.6 * $t) + [math]::Sin($PI2 * 329.6 * $t) + [math]::Sin($PI2 * 392.0 * $t)) / 3.0
    $shimmer = 0.15 * [math]::Sin($PI2 * 784.0 * $t) * $trem
    $e = Env $t $dur 0.25 0.6
    $buf[$i] = ($chord * 0.8 + $shimmer) * $e * 0.8
  }
  Write-Wav $buf (Join-Path $outDir "siker.wav") $rate
}

Gen-Nyikorgas
Gen-Lanc
Gen-Suttogas
Gen-Szel
Gen-Szivveres
Gen-Reccsenes
Gen-Sikoly
Gen-Siker

Write-Host "Kész. Minden hang elkészült."
