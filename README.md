# 🔎 Figma AI Audit Plugin

Plugin MVP para auditar diferenças visuais entre um frame de design e um print da implementação.

## O que já está implementado

- Leitura do **frame selecionado** no Figma.
- Export do frame em PNG e extração de **JSON estrutural** (nós, texto, cor, dimensões).
- Upload de print da implementação via UI do plugin.
- Comparação local pixel-a-pixel com threshold de sensibilidade.
- Agrupamento de diferenças por connected components (flood fill) + filtro de ruído por área mínima.
- Criação automática de:
  - `🔎 Auditoria — [Nome da Tela]`
  - Print sobreposto
  - Bounding boxes das diferenças
  - Cards de inconsistência
  - Conectores entre boxes e cards
- Modo opcional de IA por endpoint configurável (baixo custo/gratuito), com fallback local.

## Estrutura do projeto

- `manifest.json`: configuração do plugin Figma.
- `code.js`: controller principal no contexto do Figma (API de nós, criação do frame de auditoria).
- `ui.html`: interface do usuário e engine de comparação visual em Canvas.

## Como integrar ao Figma (passo a passo)

1. Abra o Figma Desktop.
2. Vá em **Plugins → Development → Import plugin from manifest...**.
3. Selecione o arquivo `manifest.json` deste repositório.
4. Abra um arquivo de design e selecione **1 frame** (a fonte da verdade).
5. Rode o plugin em **Plugins → Development → Figma AI Audit Plugin**.
6. No plugin:
   - Clique em **Ler frame selecionado**.
   - Faça upload do print da implementação.
   - Ajuste a sensibilidade.
   - (Opcional) Ative IA e informe endpoint.
   - Clique em **Gerar Auditoria**.
7. O plugin criará o frame de auditoria ao lado do frame original.

## Contrato de IA (opcional)

### Request esperado

```json
{
  "design_structure": { "elements": [] },
  "diff_regions": [
    { "x": 100, "y": 50, "w": 80, "h": 30 }
  ]
}
```

### Response esperado

```json
[
  {
    "type": "font_size",
    "title": "Texto com escala incorreta",
    "message": "Tamanho deveria ser Heading H4 (20px)",
    "severity": "medium",
    "coordinates": { "x": 100, "y": 50, "w": 80, "h": 30 },
    "tags": ["FONTE"]
  }
]
```

## Observações de segurança

- O processamento principal do diff é local no UI do plugin.
- O plugin não persiste imagens em storage externo por padrão.
- Se IA externa for usada, você controla o endpoint e o tratamento/anonimização dos dados.

## Próximos passos sugeridos

- Mover a etapa de diff para Web Worker.
- Adicionar presets de threshold por tipo de tela.
- Melhorar classificação local com heurísticas por tipo de componente.
- Suportar OCR para validações textuais finas.
