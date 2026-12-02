(async()=>{
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const check=(v,m)=>{if(!v)throw Error(m);};
  const until=async fn=>{const end=Date.now()+30000;while(!fn()){if(Date.now()>end)throw Error('timeout');await wait(40);}};
  try{
    await until(()=>window.escapeGame?.scene.isActive('StartScene'));
    const game=window.escapeGame,state=window.gameState;
    state.reset();state.currentRoom='통제실';
    game.scene.getScene('StartScene').scene.start('GameScene');
    await until(()=>game.scene.isActive('GameScene'));await wait(200);
    const scene=game.scene.getScene('GameScene');scene.pausedForMenu=true;
    const Original=RecordPuzzle;RecordPuzzle=class extends Original{constructor(...args){super(...args);window.testRecord=this;}};
    const room=new ControlRoom(scene,scene.investigationPanel,state,scene.feedback);
    room.openRecordPuzzle();check(scene.investigationPanel.message.text.includes('전원이 꺼져'),'power gate');scene.investigationPanel.hide();
    state.solvePuzzle('배선');room.openDoor();check(scene.investigationPanel.message.text.includes('기록'),'record gate');scene.investigationPanel.hide();
    room.openRecordPuzzle();let puzzle=window.testRecord;
    const validate=()=>{
      for(const e of puzzle.elements){const b=e.getBounds();check(b.left>=-1&&b.top>=-1&&b.right<=scene.scale.width+1&&b.bottom<=scene.scale.height+1,'offscreen '+e.text);}
      check(puzzle.body.getBounds().bottom < puzzle.placeLabel.getBounds().top-12,'record text overlaps place button');
      const buttons=puzzle.elements.filter(e=>e.input&&e.depth===200);
      for(let i=0;i<buttons.length;i++){check(buttons[i].displayHeight>=43,'small button');for(let j=i+1;j<buttons.length;j++)check(!Phaser.Geom.Intersects.RectangleToRectangle(buttons[i].getBounds(),buttons[j].getBounds()),'button overlap');}
    };
    for(const id of ['A','B','C','D']){puzzle.selected=id;puzzle.refresh();validate();}
    const permutations=arr=>arr.length?arr.flatMap((v,i)=>permutations(arr.filter((_,j)=>i!==j)).map(rest=>[v,...rest])):[[]];
    let accepted=0;
    puzzle.destroy();
    for(const input of permutations(['A','B','C','D'])){
      const p=new Original(scene,()=>accepted++);p.input=[...input];p.check();
      if(input.join('')!=='BADC'){check(p.input.join('')===input.join(''),'wrong input lost');p.destroy();}
    }
    check(accepted===1,'only one permutation');
    room.openRecordPuzzle();puzzle=window.testRecord;puzzle.selected='B';puzzle.place();puzzle.place();check(puzzle.input.length===1,'duplicate fragment');puzzle.destroy();
    room.openRecordPuzzle();check(window.testRecord.input.length===0,'close resets');window.testRecord.destroy();
    state.save();state.reset();state.load();check(!state.isSolved('기록 복원'),'unconfirmed saved');
    room.openRecordPuzzle();puzzle=window.testRecord;
    await wait(120);
    const click=async text=>{
      const label=puzzle.elements.find(e=>e.text===text);check(label,'missing '+text);
      const c=game.canvas.getBoundingClientRect(),b=label.getBounds();const ev={clientX:c.left+b.centerX,clientY:c.top+b.centerY,bubbles:true,button:0};
      game.canvas.dispatchEvent(new MouseEvent('mousemove',ev));game.canvas.dispatchEvent(new MouseEvent('mousedown',{...ev,buttons:1}));game.canvas.dispatchEvent(new MouseEvent('mouseup',ev));await wait(70);
    };
    await click('B');await click('B · 다음 칸에 넣기');await click('한 칸 지우기');check(puzzle.input.length===0,'undo');
    await click('A');await click('A · 다음 칸에 넣기');await click('초기화');check(puzzle.input.length===0,'reset');
    for(const id of ['B','A','D','C']){await click(id);await click(id+' · 다음 칸에 넣기');}
    check(!state.isSolved('기록 복원'),'must confirm');await click('복원 확인');
    check(state.isSolved('기록 복원')&&state.clueIds.includes('monitor-record'),'saved reward');
    check(state.notes.filter(n=>n.startsWith('복원 기록')).length===4,'four pages');
    state.save();state.reset();state.load();room.openRecordPuzzle();check(state.notes.length===4,'reload/reinspect duplicated');scene.investigationPanel.hide();
    state.discoverDocument('incident-records');state.discoverDocument('facility-map');room.openDoor();
    check(scene.children.list.some(e=>e.text==='비상문 해제'&&e.visible),'door enabled');
    scene.children.list.filter(e=>e.depth===200||e.depth===199).forEach(e=>e.destroy());
    state.reset();state.currentRoom='통제실';state.solvePuzzle('비상문');
    room.openDoor();await until(()=>game.scene.isActive('ResultScene'));check(game.scene.getScene('ResultScene').success,'old open door');
    state.reset();check(!state.isSolved('기록 복원')&&!state.clueIds.includes('monitor-record'),'new game reset');
    game.scene.getScene('ResultScene').scene.start('GameScene');await until(()=>game.scene.isActive('GameScene'));await wait(350);const endScene=game.scene.getScene('GameScene');
    new RecordPuzzle(endScene,()=>{}).selected='C';window.testRecord.refresh();
    fetch('/report',{method:'POST',body:JSON.stringify({ok:true,width:scene.scale.width,permutations:24,saveRestore:true,legacyOpenDoor:true})});
  }catch(error){fetch('/report',{method:'POST',body:JSON.stringify({ok:false,error:error.stack})});}
})();
