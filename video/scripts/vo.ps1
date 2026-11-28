# Genera la voz en off con la voz española de Windows (Microsoft Helena). Uso: powershell -File scripts/vo.ps1
Add-Type -AssemblyName System.Speech
$out = Join-Path $PSScriptRoot "..\public\vo"
New-Item -ItemType Directory -Force $out | Out-Null
$lines = [ordered]@{
  "s1" = "Piura. Temporada de lluvias. El Senamhi prevé más de cien milímetros sobre Catacaos."
  "s2" = "El desagüe colapsa. Miles de familias se quedan sin agua. Y las antenas son lo primero que falla. Las llamadas se pierden. Los grupos se saturan. En medio del caos, un pedido de auxilio puede quedar enterrado bajo cien mensajes."
  "s3a" = "Con Catacaos Resiliente, un solo toque basta. Los vecinos a menos de doscientos metros reciben la alerta al instante. Si en tres minutos nadie responde, toda la zona se entera."
  "s3b" = "Y sin internet, el reporte se guarda en el celular, y se envía solo al volver la señal, con la hora real del incidente. El SOS viaja por SMS."
  "s4" = "La app reúne los ciento cincuenta y cuatro hospitales y postas de la provincia, tomados del registro oficial Renipress. Y quien acude a ayudar, tiene nombre y rostro. Sin anónimos. Una comunidad que se reconoce."
  "s5" = "Para la Municipalidad, es su primer centro de mando digital. Cada caso, cada voluntario y cada albergue, en un solo mapa, actualizado cada quince segundos. Los recursos llegan a donde hacen falta, no a donde se llamó más fuerte."
  "r2b" = "Hasta hoy. Esta es Catacaos Resiliente, funcionando de verdad."
  "r3b" = "Y cada vecino sigue su reporte: su estado, la hora, y quién va en camino."
  "s6" = "Catacaos Resiliente. Que ningún pedido de ayuda se pierda."
}
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.SelectVoice("Microsoft Helena Desktop")
$s.Rate = 0
foreach ($k in $lines.Keys) {
  $f = Join-Path $out "$k.wav"
  $s.SetOutputToWaveFile($f)
  $s.Speak($lines[$k])
  $s.SetOutputToNull()
  $len = (Get-Item $f).Length
  "$k bytes=$len"
}
# Vertical: ritmo más rápido y enérgico.
$s.Rate = 2
$fast = [ordered]@{
  "v1" = "¿Qué pasa cuando se cae la señal en una inundación?"
  "v2" = "Un toque al SOS, y tus vecinos y la municipalidad se enteran al instante."
  "v3" = "Hospitales y postas a menos de cinco kilómetros. Con datos oficiales."
  "v4" = "Vecinos con nombre y foto. Sin anónimos."
  "v5" = "Catacaos Resiliente. Piloto en Catacaos."
}
foreach ($k in $fast.Keys) {
  $f = Join-Path $out "$k.wav"
  $s.SetOutputToWaveFile($f)
  $s.Speak($fast[$k])
  $s.SetOutputToNull()
}
$s.Dispose()
