const TRAILS=[
['Discovery Express 11','Sesame Street','Main Lodge','🟢',450,220,440,55,1000,280],
['Broadway Express 1','Broadway','Main Lodge','🔵',950,285,385,110,1400,245],
['Stump Alley Express 2','Stump Alley','The Mill','🔵',1400,320,350,150,1800,235],
['Canyon Express 16','Downhill','Canyon Lodge','🔵',1550,340,320,170,1600,210],
['Eagle Express 15','Sleepy Hollow','Eagle Lodge','🟢',1250,270,365,180,1800,250],
['Upper Panorama Gondola','Cornice Bowl','McCoy Station','◆',1800,475,285,130,1450,175],
['Endless Freeride','Backcountry arcade','','∞',Infinity,305,355,165,1550,210]
].map(([lift,name,base,icon,len,max,width,amp,wave,gap])=>({lift,name,base,icon,len:len*2.5,max:icon==='🟢'?Math.max(max,310)*1.4:icon==='🔵'?max*1.4:max*1.25,width:Math.round(width*1.65),amp:amp*1.1,wave:wave*1.25,gap:gap*1.15}));