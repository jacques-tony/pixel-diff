figma.showUI(__html__, { width: 420, height: 640 });

function rgbaToHex(paint) {
  if (!paint || paint.type !== "SOLID") return null;
  const toHex = (value) => {
    const n = Math.max(0, Math.min(255, Math.round(value * 255)));
    return n.toString(16).padStart(2, "0");
  };
  return `#${toHex(paint.color.r)}${toHex(paint.color.g)}${toHex(paint.color.b)}`;
}

function extractNode(node) {
  const base = {
    id: node.id,
    name: node.name,
    type: node.type,
    x: node.x,
    y: node.y,
    width: node.width,
    height: node.height,
    visible: node.visible
  };

  if ("fills" in node && Array.isArray(node.fills)) {
    const solid = node.fills.find((f) => f.type === "SOLID");
    if (solid) base.backgroundColor = rgbaToHex(solid);
  }

  if ("cornerRadius" in node && typeof node.cornerRadius === "number") {
    base.borderRadius = node.cornerRadius;
  }

  if (node.type === "TEXT") {
    base.text = node.characters;
    base.fontSize = node.fontSize;
    base.fontName = node.fontName;
    if (Array.isArray(node.fills)) {
      const textFill = node.fills.find((f) => f.type === "SOLID");
      if (textFill) base.color = rgbaToHex(textFill);
    }
  }

  return base;
}

function extractStructure(frame) {
  const nodes = [];
  const walk = (node) => {
    nodes.push(extractNode(node));
    if ("children" in node) {
      for (const child of node.children) {
        walk(child);
      }
    }
  };
  walk(frame);
  return { elements: nodes };
}

async function sendSelectionToUI() {
  const selection = figma.currentPage.selection;
  if (selection.length !== 1 || selection[0].type !== "FRAME") {
    figma.ui.postMessage({
      type: "selection-error",
      message: "Selecione exatamente 1 frame para iniciar a auditoria."
    });
    return;
  }

  const frame = selection[0];
  const pngBytes = await frame.exportAsync({ format: "PNG" });
  const structure = extractStructure(frame);

  figma.ui.postMessage({
    type: "selection-data",
    frame: {
      id: frame.id,
      name: frame.name,
      width: frame.width,
      height: frame.height,
      x: frame.x,
      y: frame.y
    },
    imageBytes: pngBytes,
    structure
  });
}

function createTag(label) {
  const tag = figma.createFrame();
  tag.layoutMode = "HORIZONTAL";
  tag.primaryAxisSizingMode = "AUTO";
  tag.counterAxisSizingMode = "AUTO";
  tag.paddingLeft = 8;
  tag.paddingRight = 8;
  tag.paddingTop = 4;
  tag.paddingBottom = 4;
  tag.itemSpacing = 4;
  tag.cornerRadius = 6;
  tag.fills = [{ type: "SOLID", color: { r: 0.92, g: 0.95, b: 1 } }];
  tag.strokes = [{ type: "SOLID", color: { r: 0.72, g: 0.78, b: 0.95 } }];
  tag.strokeWeight = 1;

  const text = figma.createText();
  text.fontName = { family: "Inter", style: "Medium" };
  text.fontSize = 11;
  text.fills = [{ type: "SOLID", color: { r: 0.2, g: 0.29, b: 0.48 } }];
  text.characters = label;
  tag.appendChild(text);
  return tag;
}

function createCard(issue, index) {
  const card = figma.createFrame();
  card.name = `Inconsistência ${index + 1}`;
  card.layoutMode = "VERTICAL";
  card.primaryAxisSizingMode = "AUTO";
  card.counterAxisSizingMode = "FIXED";
  card.resize(360, 10);
  card.itemSpacing = 8;
  card.paddingLeft = 12;
  card.paddingRight = 12;
  card.paddingTop = 12;
  card.paddingBottom = 12;
  card.cornerRadius = 12;
  card.fills = [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }];
  card.strokes = [{ type: "SOLID", color: { r: 0.89, g: 0.9, b: 0.93 } }];
  card.strokeWeight = 1;

  const status = figma.createText();
  status.fontName = { family: "Inter", style: "Medium" };
  status.fontSize = 11;
  status.characters = `[X Não resolvido] [${issue.severity?.toUpperCase() || "MÉDIA"}]`;
  status.fills = [{ type: "SOLID", color: { r: 0.38, g: 0.43, b: 0.52 } }];
  card.appendChild(status);

  const title = figma.createText();
  title.fontName = { family: "Inter", style: "Semi Bold" };
  title.fontSize = 14;
  title.characters = issue.title || `Inconsistência detectada #${index + 1}`;
  title.fills = [{ type: "SOLID", color: { r: 0.1, g: 0.12, b: 0.16 } }];
  card.appendChild(title);

  const message = figma.createText();
  message.fontName = { family: "Inter", style: "Regular" };
  message.fontSize = 12;
  message.characters = issue.message || "Diferença visual detectada na comparação pixel-a-pixel.";
  message.fills = [{ type: "SOLID", color: { r: 0.26, g: 0.3, b: 0.38 } }];
  message.resize(336, message.height);
  card.appendChild(message);

  const tagRow = figma.createFrame();
  tagRow.layoutMode = "HORIZONTAL";
  tagRow.primaryAxisSizingMode = "AUTO";
  tagRow.counterAxisSizingMode = "AUTO";
  tagRow.itemSpacing = 6;
  tagRow.fills = [];
  const tags = issue.tags && issue.tags.length ? issue.tags : [issue.type || "VISUAL"];
  for (const tag of tags.slice(0, 4)) {
    tagRow.appendChild(createTag(String(tag).toUpperCase()));
  }
  card.appendChild(tagRow);

  return card;
}

async function ensureFonts() {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  await figma.loadFontAsync({ family: "Inter", style: "Medium" });
  await figma.loadFontAsync({ family: "Inter", style: "Semi Bold" });
}

async function createAuditFrame(payload) {
  await ensureFonts();

  const { frameInfo, screenshotBytes, issues } = payload;
  const source = figma.currentPage.findOne((node) => node.id === frameInfo.id);
  if (!source || source.type !== "FRAME") {
    throw new Error("Frame original não encontrado. Recarregue o plugin e tente novamente.");
  }

  const audit = figma.createFrame();
  audit.name = `🔎 Auditoria — ${frameInfo.name}`;
  audit.layoutMode = "HORIZONTAL";
  audit.counterAxisSizingMode = "AUTO";
  audit.primaryAxisSizingMode = "AUTO";
  audit.itemSpacing = 32;
  audit.paddingLeft = 24;
  audit.paddingRight = 24;
  audit.paddingTop = 24;
  audit.paddingBottom = 24;
  audit.fills = [{ type: "SOLID", color: { r: 0.97, g: 0.97, b: 0.98 } }];

  const canvasWrap = figma.createFrame();
  canvasWrap.name = "Print + marcações";
  canvasWrap.layoutMode = "NONE";
  canvasWrap.resize(frameInfo.width, frameInfo.height);
  canvasWrap.fills = [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }];
  canvasWrap.cornerRadius = 10;
  canvasWrap.clipsContent = true;

  const printRect = figma.createRectangle();
  printRect.name = "Print desenvolvido";
  printRect.resize(frameInfo.width, frameInfo.height);
  const image = figma.createImage(new Uint8Array(screenshotBytes));
  printRect.fills = [
    {
      type: "IMAGE",
      scaleMode: "FILL",
      imageHash: image.hash
    }
  ];
  canvasWrap.appendChild(printRect);

  const cardsColumn = figma.createFrame();
  cardsColumn.name = "Cards de inconsistência";
  cardsColumn.layoutMode = "VERTICAL";
  cardsColumn.primaryAxisSizingMode = "AUTO";
  cardsColumn.counterAxisSizingMode = "AUTO";
  cardsColumn.itemSpacing = 16;
  cardsColumn.fills = [];

  const connectors = [];

  issues.forEach((issue, index) => {
    const box = figma.createRectangle();
    box.name = `Diferença ${index + 1}`;
    box.x = issue.coordinates.x;
    box.y = issue.coordinates.y;
    box.resize(Math.max(16, issue.coordinates.w), Math.max(16, issue.coordinates.h));
    box.fills = [{ type: "SOLID", color: { r: 1, g: 0.23, b: 0.19 }, opacity: 0.1 }];
    box.strokes = [{ type: "SOLID", color: { r: 1, g: 0.23, b: 0.19 } }];
    box.strokeWeight = 2;
    box.cornerRadius = 4;
    canvasWrap.appendChild(box);

    const card = createCard(issue, index);
    cardsColumn.appendChild(card);

    connectors.push({ box, card });
  });

  audit.appendChild(canvasWrap);
  audit.appendChild(cardsColumn);
  figma.currentPage.appendChild(audit);

  audit.x = source.x + source.width + 120;
  audit.y = source.y;

  for (const item of connectors) {
    const line = figma.createConnector();
    line.name = "Conector de inconsistência";
    line.connectorStart = {
      endpointNodeId: item.box.id,
      magnet: "AUTO"
    };
    line.connectorEnd = {
      endpointNodeId: item.card.id,
      magnet: "AUTO"
    };
    line.strokeWeight = 2;
    line.strokes = [{ type: "SOLID", color: { r: 1, g: 0.32, b: 0.28 } }];
    figma.currentPage.appendChild(line);
  }

  figma.viewport.scrollAndZoomIntoView([audit]);
}

figma.ui.onmessage = async (msg) => {
  try {
    if (msg.type === "get-selection") {
      await sendSelectionToUI();
      return;
    }

    if (msg.type === "create-audit") {
      await createAuditFrame(msg.payload);
      figma.notify("Auditoria gerada com sucesso.");
      return;
    }

    if (msg.type === "cancel") {
      figma.closePlugin();
    }
  } catch (error) {
    figma.notify(`Erro: ${error.message}`);
    figma.ui.postMessage({ type: "runtime-error", message: error.message });
  }
};
