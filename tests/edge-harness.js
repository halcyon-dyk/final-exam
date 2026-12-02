// Read-only product review: reproduce UI edge cases in an isolated test save.
(async () => {
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const until = async fn => { const end = Date.now() + 45000; while (!fn()) { if (Date.now() > end) throw Error('boot timeout'); await wait(50); } };
  try {
    await until(() => window.escapeGame?.scene.isActive('StartScene'));
    const game = window.escapeGame, state = window.gameState;
    const start = game.scene.getScene('StartScene');
    const initialWidth = start.scale.width;
    state.addItem('드라이버');
    const savedBefore = localStorage.getItem('escapeGameState');
    start.confirmNewGame();
    const check = (value, message) => { if (!value) throw Error(message); };
    const clickConfirmation = async label => {
      const text = start.confirmElements.find(e => e.text === label);
      const b = game.canvas.getBoundingClientRect();
      const options = {clientX:b.left+text.x*b.width/start.scale.width,clientY:b.top+text.y*b.height/start.scale.height,bubbles:true,button:0};
      game.canvas.dispatchEvent(new MouseEvent('mousemove',options));
      game.canvas.dispatchEvent(new MouseEvent('mousedown',{...options,buttons:1}));
      game.canvas.dispatchEvent(new MouseEvent('mouseup',options));
      await wait(100);
    };
    for (const [w,h] of [[320,640],[960,640],[390,600],[320,480],[320,640]]) {
      window.liveResize(JSON.stringify({width:w,height:h}));
      await until(() => start.scale.width === w && start.scale.height === Math.max(h,w<600?640:480)); await wait(250);
      check(start.confirmElements.length === 7, 'dialog/shield duplicate or missing');
      for (const element of start.confirmElements) {
        const b = element.getBounds();
        check(b.left >= -1 && b.top >= -1 && b.right <= start.scale.width+1 && b.bottom <= start.scale.height+1, 'confirmation offscreen: '+JSON.stringify({text:element.text,b,width:start.scale.width,height:start.scale.height}));
      }
      check(localStorage.getItem('escapeGameState') === savedBefore, 'resize changed save');
    }
    const clippedConfirmation = start.confirmElements.filter(e => e.input && e.depth === 500)
      .some(e => { const b = e.getBounds(); return b.left < 0 || b.right > 320; });
    const confirmationBounds = start.confirmElements.filter(e => e.input && e.depth === 500).map(e => ({ x: e.x, right: e.getBounds().right }));
    await clickConfirmation('취소');
    check(!start.confirmElements.length && state.hasItem('드라이버') && localStorage.getItem('escapeGameState') === savedBefore, 'cancel lost save');
    start.confirmNewGame();
    window.liveResize(JSON.stringify({width:390,height:640}));
    await until(() => start.scale.width === 390); await wait(250);
    await clickConfirmation('새 게임');
    await until(() => game.scene.isActive('GameScene')); await wait(300);
    check(!state.items.length && !state.isSolved('상자'), 'new game did not reset');
    let scene = game.scene.getScene('GameScene'); scene.pausedForMenu = true;
    state.solvePuzzle('상자'); scene.scene.restart(); await wait(350);
    scene = game.scene.getScene('GameScene'); scene.pausedForMenu = true;
    const driver = scene.children.list.find(e => e.text === '드라이버' && e.input);
    const driverArea = scene.children.list.find(e => e.type === 'Rectangle' && e.input && Math.abs(e.x-driver.x)<1 && Math.abs(e.y-(scene.layout.stage.y+scene.layout.stage.height*.74))<1);
    driver.emit('pointerdown');
    const driverRemainsAfterPickup = driver.active && driver.visible && state.hasItem('드라이버');
    check(!driver.active && !driverArea.active && state.items.filter(i=>i==='드라이버').length===1, 'pickup target remains or reward missing');
    scene.investigationPanel.hide();
    scene.pausedForMenu=false;
    window.liveResize(JSON.stringify({width:320,height:360}));
    await until(() => scene.scale.width===320 && scene.scale.height===640); await wait(400);
    scene = game.scene.getScene('GameScene'); scene.pausedForMenu=true;
    scene.inventoryPanel.show();
    const stage = scene.layout.stage, panel = scene.layout.panel;
    check(stage.height>0 && stage.y+stage.height<panel.y && panel.y+panel.height<scene.nextArrow.y, 'short layout overlaps');
    check(document.documentElement.scrollHeight>=640, 'short page not scrollable');
    check(game.input.touch.capture===false && getComputedStyle(game.canvas).touchAction==='pan-y','touch scrolling blocked');
    scene.inventoryPanel.itemTexts[0].emit('pointerdown');
    check(state.selectedItem==='드라이버','short inventory selection');
    scene.children.list.find(e=>e.text==='환풍구 덮개').emit('pointerdown');
    check(state.isSolved('정비실 통로'),'driver unusable after resize');
    scene.feedback.cue?.setVisible(false);
    window.scrollTo(0,document.documentElement.scrollHeight);
    await wait(100);
    const arrow=scene.nextArrow, canvasBounds=game.canvas.getBoundingClientRect();
    const arrowBounds=arrow.getBounds();
    const ax=canvasBounds.left+arrowBounds.centerX, ay=canvasBounds.top+arrowBounds.centerY;
    check(ay>=0 && ay<innerHeight,'cannot scroll to navigation');
    window.liveClick(JSON.stringify({x:ax,y:ay}));
    await wait(350); check(state.currentRoom==='정비실','short navigation click');
    scene = game.scene.getScene('GameScene'); scene.pausedForMenu=false;
    window.liveResize(JSON.stringify({width:960,height:360}));
    await until(() => scene.scale.width===960 && scene.scale.height===480); await wait(400);
    scene = game.scene.getScene('GameScene');
    check(scene.layout.stage.height>0 && scene.layout.panel.y+scene.layout.panel.height<scene.nextArrow.y,'short desktop layout');
    window.liveReport(JSON.stringify({ ok: true, initialWidth, clippedConfirmation, confirmationBounds, confirmationResizeAndClicks:true, driverRemainsAfterPickup:Boolean(driverRemainsAfterPickup), shortViewportStageHeight: stage.height, shortScrollNavigation:true, shortDesktopHeight:scene.scale.height }));
  } catch (error) { window.liveReport(JSON.stringify({ ok: false, error: error.stack })); }
})();
