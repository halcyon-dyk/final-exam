(async () => {
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const until = async fn => { const end=Date.now()+45000; while(!fn()){if(Date.now()>end)throw Error('timeout');await wait(50);} };
  const check = (value,message) => {if(!value)throw Error(message);};
  try {
    await until(()=>window.escapeGame?.scene.isActive('StartScene'));
    const game=window.escapeGame,state=window.gameState;
    state.reset(); state.setRoom('정비실');
    game.scene.getScene('StartScene').scene.start('GameScene');
    await until(()=>game.scene.isActive('GameScene')); await wait(300);
    const scene=game.scene.getScene('GameScene');
    const click=async label=>{
      const text=scene.children.list.filter(e=>e.active&&e.visible&&e.text===label).sort((a,b)=>b.depth-a.depth)[0];
      check(text,'missing '+label);
      const b=text.getBounds(),c=game.canvas.getBoundingClientRect();
      window.liveClick(JSON.stringify({x:c.left+b.centerX,y:c.top+b.centerY})); await wait(180);
    };
    await click('공구함');
    for(const symbol of ['⬡','□','△'])await click(symbol);
    await click('확인'); check(!state.isSolved('공구함'),'wrong sequence accepted');
    const inputs=[];
    for(const symbol of ['△','⬡','□']) {
      await click(symbol);
      inputs.push(scene.children.list.find(e=>e.active&&e.visible&&e.text?.startsWith('입력:'))?.text);
    }
    check(inputs[2]==='입력: △ → ⬡ → □','clicks not registered: '+JSON.stringify(inputs));
    await click('확인');
    check(state.isSolved('공구함'),'correct sequence rejected');
    check(state.items.filter(i=>i==='배터리').length===1,'battery reward');
    await click('열린 공구함');
    check(state.items.filter(i=>i==='배터리').length===1,'duplicate battery');
    window.liveReport(JSON.stringify({ok:true,width:scene.scale.width,inputs,toolboxSolved:true,batteryCount:1}));
  }catch(error){window.liveReport(JSON.stringify({ok:false,error:error.stack}));}
})();
