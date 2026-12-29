param([string]$File='demo')
$ErrorActionPreference='Stop'
$root=Join-Path $PSScriptRoot '..\.checks'
$path=(Resolve-Path -LiteralPath (Join-Path $root "$File.pptx")).Path
$office=New-Object -ComObject PowerPoint.Application
$origAlert=$office.DisplayAlerts
try {
 $office.DisplayAlerts=1
 $deck=$office.Presentations.Open($path,0,0,0)
 $slideCount=$deck.Slides.Count
 if($slideCount -ne 10){throw "Unexpected number of pages $slideCount"}
 $before=@()
 for($pos=1;$pos -le $slideCount;$pos++){
  $slide=$deck.Slides.Item($pos)
  $slide.Export((Join-Path $root "$File-$pos.png"),'PNG',1024,576)
  $notes=$slide.NotesPage.Shapes.Placeholders.Item(2).TextFrame.TextRange.Text
  if(!$notes){throw "Empty speaker notes on page $pos"}
  $all=''
  foreach($el in $slide.Shapes) {
   if ($el.HasTextFrame -and $el.TextFrame.HasText) {
    $range=$el.TextFrame.TextRange
    $all+=$range.Text
    if($range.BoundHeight -gt $el.Height+2 -or $range.BoundWidth -gt $el.Width+2){Write-Output "Text overrun on page $pos $($el.Name) $($range.BoundWidth) $($el.Width) $($range.BoundHeight) $($el.Height)"}
   }
  }
  $before+=$all
 }
 $slide=$deck.Slides.Item(7)
 $slide.Shapes.Item(1).TextFrame.TextRange.Text='Edited page 7'
 $left=$slide.Shapes.Item(4).Left
 $slide.Shapes.Item(4).Left=$left+5
 $out=Join-Path $root "$File-edit.pptx"
 $deck.SaveAs($out,24)
 $deck.Close()
 $deck=$office.Presentations.Open($out,-1,0,0)
 if($deck.Slides.Item(7).Shapes.Item(1).TextFrame.TextRange.Text -ne 'Edited page 7' -or [Math]::Abs($deck.Slides.Item(7).Shapes.Item(4).Left-$left-5) -gt .1){throw 'Slide edit not persisted'}
 foreach($pos in 1..10){if($pos -ne 7){
 $all='';foreach($el in $deck.Slides.Item($pos).Shapes){if ($el.HasTextFrame -and $el.TextFrame.HasText){$all+=$el.TextFrame.TextRange.Text}}
 if($all -ne $before[$pos-1]){throw "Changed page $pos"}
 }}
 Write-Output "PowerPoint $($office.Version) validated $slideCount slides, notes, edit, move and save round trip"
}finally{
 if($deck){try{$deck.Saved=-1;$deck.Close()}catch{}}
 $office.DisplayAlerts=$origAlert
 if(!$office.Presentations.Count){$office.Quit()}
}
