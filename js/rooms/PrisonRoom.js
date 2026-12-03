class PrisonRoom {
  constructor(scene, panel, state, feedback) {
    this.scene = scene;
    this.panel = panel;
    this.state = state;
    this.feedback = feedback;
  }

  create() {
    const stage = this.scene.layout.stage;

    this.createBackground(stage);
    this.createObject(stage.x + stage.width * 0.67, stage.y + stage.height * 0.30, stage.width * 0.28, stage.height * 0.16, "벽 낙서", "삼각형 → 원 → 사각형 기호가 표시되어 있다.", () => {
      window.audioManager.playEffect("scribble");
      this.state.addNote("상자 기호 순서: 삼각형 → 원 → 사각형");
    });
    const legacyNote = "기호 값: 원=2, 사각형=7, 삼각형=4";
    const prisonNote = `${legacyNote}\n\n감시를 피해 숫자를 기호로 남겼다. 상자 안의 도구로 환풍구를 열어라. 다음 안내는 정비실 작업일지에 있다. — R`;
    this.createObject(stage.x + stage.width * 0.5, stage.y + stage.height * 0.845, stage.width * 0.12, stage.height * 0.08, "바닥 쪽지", prisonNote, () => {
      window.audioManager.playEffect("paper");
      this.state.addClue("prison-note", prisonNote, legacyNote);
    });

    if (this.state.isSolved("상자")) {
      this.boxTag = this.createObject(stage.x + stage.width * 0.80, stage.y + stage.height * 0.59, stage.width * 0.25, stage.height * 0.40, "열린 상자", "", () => {
        this.panel.show("열린 상자", this.state.hasItem("드라이버") ? "드라이버는 이미 꺼냈다. 보관함에서 선택해 사용할 수 있다." : "상자 안에 드라이버가 있다. 드라이버를 눌러 가져가세요.");
      });
      if (!this.state.hasItem("드라이버")) {
        this.createObject(stage.x + stage.width * 0.80, stage.y + stage.height * 0.74, stage.width * 0.14, stage.height * 0.08, "드라이버", "드라이버를 획득했다.", (object, tag) => {
          this.state.addItem("드라이버");
          this.state.solvePuzzle("드라이버 획득");
          this.boxTag.refreshStatus();
          object.destroy();
          tag.destroy();
          if (this.scene.inventoryPanel.background.visible) {
            this.scene.inventoryPanel.render();
          }
          this.feedback.play("드라이버를 획득했다. 환풍구에 사용해 보세요.");
        });
      }
      this.ventTag = this.createObject(stage.x + stage.width * 0.30, stage.y + stage.height * 0.425, stage.width * 0.28, stage.height * 0.20, this.state.isSolved("정비실 통로") ? "열린 환풍구" : "환풍구 덮개", "드라이버로 나사를 풀 수 있다.", () => this.openVent());
      return;
    }

    this.createObject(stage.x + stage.width * 0.80, stage.y + stage.height * 0.68, stage.width * 0.25, stage.height * 0.23, "잠긴 상자", "비밀번호를 입력해야 열 수 있다.", () => {
      window.audioManager.playEffect("metal");
      if (this.state.notes.length < 2) {
        this.panel.show("상자", "비밀번호 단서를 먼저 찾아야 한다.");
        return;
      }
      new CodePuzzle(this.scene, "427", () => {
        this.state.solvePuzzle("상자");
        window.audioManager.playEffect("unlock");
        this.feedback.play("상자가 열렸다.");
        this.scene.time.delayedCall(300, () => this.scene.scene.restart());
      });
    });
  }

  createBackground(stage) {
    this.background = this.scene.add.image(
      stage.x + stage.width / 2,
      stage.y + stage.height / 2,
      this.state.isSolved("정비실 통로") ? "prisonBoxVentOpen" : this.state.isSolved("상자") ? "prisonBoxOpen" : "prisonBackground",
    ).setDisplaySize(stage.width, stage.height);
  }

  openVent() {
    if (this.state.isSolved("정비실 통로")) {
      this.panel.show("열린 환풍구", "덮개가 제거되어 정비실로 가는 통로가 열려 있다.");
      return;
    }
    if (this.state.selectedItem !== "드라이버") {
      this.panel.show("환풍구", "보관함에서 드라이버를 선택한 뒤 사용하세요.");
      return;
    }
    this.state.solvePuzzle("정비실 통로");
    if (this.background) this.background.setTexture("prisonBoxVentOpen").setDisplaySize(this.scene.layout.stage.width, this.scene.layout.stage.height);
    this.ventTag?.setText("열린 환풍구");
    this.panel.hide();
    window.audioManager.playEffect("screwdriver");
    this.feedback.play("환풍구 덮개가 제거되었다.\n정비실로 가는 통로가 열렸다.", "feedback", 5000);
  }

  createObject(x, y, width, height, label, message, onInspect) {
    const object = this.scene.add.rectangle(x, y, width, height, 0xd79a32, 0.01).setInteractive({ useHandCursor: true });
    const tag = this.scene.add.text(x, y - height / 2 - 8, label, {
      color: "#d7d2c8",
      backgroundColor: "#30363a",
      fontFamily: "sans-serif",
      fontSize: "16px",
      padding: { left: 6, right: 6, top: 3, bottom: 3 },
    }).setOrigin(0.5, 1).setAlpha(0.72).setDepth(1).setInteractive({ useHandCursor: true });

    const refreshStatus = window.createObjectStatus(this.scene, this.state, tag, label);
    tag.refreshStatus = refreshStatus;
    object.on("pointerover", () => tag.setAlpha(1));
    object.on("pointerout", () => tag.setAlpha(0.72));
    tag.on("pointerover", () => tag.setAlpha(1));
    tag.on("pointerout", () => tag.setAlpha(0.72));
    tag.on("pointerdown", () => object.emit("pointerdown"));
    object.on("pointerdown", () => {
      this.panel.show(label, message);
      onInspect?.(object, tag);
      if (tag.scene) refreshStatus();
    });
    return tag;
  }
}

window.PrisonRoom = PrisonRoom;
