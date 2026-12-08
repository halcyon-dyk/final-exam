// Existing save data determines the PC room's item acquisition badges.
window.createObjectStatus = function(scene, state, tag, label) {
  const checks = {
    "손전등 본체": () => state.hasItem("손전등 본체") || state.hasItem("손전등"),
    "열린 상자": () => state.hasItem("드라이버"),
    "공구함": () => state.isSolved("공구함"),
  };
  const known = checks[label];
  if (!known || scene.layout.isMobile) return () => {};
  const acquisition = { "손전등 본체": "획득", "열린 상자": "드라이버 획득", "공구함": "배터리 획득" };
  const badge = scene.add.text(0, 0, acquisition[label], {
    fontFamily: "sans-serif", fontSize: "18px", color: "#d79a32", backgroundColor: "#111315",
    padding: { left: 4, right: 4, top: 2, bottom: 2 },
  }).setOrigin(1, 0).setDepth(2);
  const refresh = () => {
    const bounds = tag.getBounds();
    badge.setPosition(bounds.right, bounds.bottom + 2).setVisible(known());
  };
  tag.once("destroy", () => badge.destroy());
  refresh();
  return refresh;
};
