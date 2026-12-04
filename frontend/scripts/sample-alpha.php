<?php
$i=imagecreatefrompng('c:/xampp8.2/htdocs/Wedding Bonanza/frontend/public/invitation/couple-cutout.png');
$samples=[[0,0],[10,10],[50,50],[288,500],[100,20],[575,0],[200,900]];
foreach($samples as $s){
  [$x,$y]=$s;
  $c=imagecolorat($i,$x,$y);
  $a=($c>>24)&0x7F; $r=($c>>16)&0xFF; $g=($c>>8)&0xFF; $b=$c&0xFF;
  echo "($x,$y) a=$a rgb=$r,$g,$b\n";
}
