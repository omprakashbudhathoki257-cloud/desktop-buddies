// drag, click, wheel and right-click shared by all floating objects
window.pointer=(el,h={})=>{
  let start,moved;
  el.onpointerdown=e=>{if(e.button)return;el.setPointerCapture(e.pointerId);start=[e.screenX,e.screenY];moved=false;buddy.drag('start')};
  el.onpointermove=e=>{if(!start)return;if(!moved&&Math.hypot(e.screenX-start[0],e.screenY-start[1])<4)return;
    if(!moved){moved=true;h.lift?.()}buddy.drag('move')};
  el.onpointerup=el.onpointercancel=()=>{if(!start)return;start=null;if(moved){buddy.drag('end');h.drop?.()}else h.click?.()};
  addEventListener('wheel',e=>{const d=Math.sign(e.deltaY||e.deltaX);buddy.nudge(e.shiftKey?{turn:d*5}:{scale:d>0?.9:1.1})});
  addEventListener('contextmenu',e=>{e.preventDefault();buddy.menu()});
};
