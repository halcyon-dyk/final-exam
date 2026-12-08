(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const check = (v, m) => { if (!v) throw Error(m); };
  const until = async f => { for (let i = 0; !f(); i++) { if (i > 700) throw Error('timeout'); await wait(40); } };
  try {
    await until(() => window.escapeGame?.scene.isActive('StartScene'));
    window.escapeGame.scene.getScene('StartScene').startNewGame();
    await until(() => window.escapeGame.scene.isActive('GameScene')); await wait(100);
    const scene = window.escapeGame.scene.getScene('GameScene'); scene.pausedForMenu = true;
    for (const [name, make] of [
      ['code', () => new CodePuzzle(scene, '427', () => {})],
      ['toolbox', () => new ToolboxPuzzle(scene, ['△','⬡','□'], () => {})],
      ['power', () => new PowerPuzzle(scene, () => {})],
      ['wire', () => new WirePuzzle(scene, () => {})],
      ['sequence', () => new SequencePuzzle(scene, ['톱니','달','눈'], () => {})],
      ['record', () => new RecordPuzzle(scene, () => {})],
    ]) {
      const puzzle = make();
      const action = text => {
        const label = puzzle.elements.find(e => e.text === text);
        return puzzle.elements.find(e => e.input && e.x === label.x && e.y === label.y);
      };
      const close = action('닫기'), confirm = action(name === 'record' ? '복원 확인' : '확인');
      check(close.width === 104 && confirm.width === 104 && close.height === 44 && confirm.height === 44, name+' button size');
      check(close.x < confirm.x && close.y === confirm.y, name+' action order');
      check(close.fillColor === 0x30363a && confirm.fillColor === 0xd79a32, name+' action color');
      if (name === 'wire') {
        puzzle.selectWire('B'); check(puzzle.wireButtons.B.button.fillColor === 0xd79a32, 'selected wire');
        puzzle.connect('3'); check(puzzle.wireButtons.B.button.fillColor === 0x30363a, 'selection reset');
        puzzle.selectWire('C');
      }
      if (name === 'record') { puzzle.selected = 'B'; puzzle.refresh(); puzzle.place(); check(puzzle.tabs[1].plate.fillColor === 0xd79a32, 'selected record'); }
      if (name === 'sequence' || name === 'toolbox') { check(puzzle.display.text === '_ → _ → _', 'empty slots'); puzzle.select(puzzle.expected[0]); check(puzzle.display.text.endsWith(' → _ → _'), 'remaining slots'); }
      if (name === 'code') puzzle.append('4');
      if (name === 'power') puzzle.toggle(0);
      window.visualCapture = 'puzzle-ui-'+name; await until(() => window.visualCapture === null);
      close.emit('pointerdown'); check(!close.scene, name+' close');
    }
    fetch('/report',{method:'POST',body:JSON.stringify({ok:true,width:scene.scale.width,puzzles:6})});
  } catch (error) { fetch('/report',{method:'POST',body:JSON.stringify({ok:false,error:error.stack})}); }
})();
