function loadXMLDoc(file) {
  return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = function (e) {
          const parser = new DOMParser();
          const xmlDoc = parser.parseFromString(e.target.result, "application/xml");
          resolve(xmlDoc);
      };
      reader.onerror = function (e) {
          reject(e);
      };
      reader.readAsText(file);
  });
}

// 強制的に改行スタイルを適用する関数
function forceWrapStyles() {
    const contentDiv = document.getElementById("content");
    // content内のすべての要素を取得
    const allElements = contentDiv.querySelectorAll("*");

    allElements.forEach(el => {
        // 1. スタイルプロパティに 'important' 付きで強制設定
        el.style.setProperty("white-space", "normal", "important");
        el.style.setProperty("word-break", "break-all", "important");
        el.style.setProperty("overflow-wrap", "break-word", "important");
        
        // 2. 古いHTML属性（nowrap）があれば削除
        if (el.hasAttribute("nowrap")) {
            el.removeAttribute("nowrap");
        }
        
        // 3. テーブルセルの場合、幅固定で文字が溢れるのを防ぐ
        if (el.tagName === "TD" || el.tagName === "TH") {
             el.style.setProperty("word-wrap", "break-word", "important");
        }
    });
}

async function handleDrop(event) {
  event.preventDefault();
  const files = event.dataTransfer.files;
  const xmlFiles = [];
  const xslFiles = [];

  for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.name.endsWith(".xml")) {
          xmlFiles.push(file);
      } else if (file.name.endsWith(".xsl")) {
          xslFiles.push(file);
      }
  }

  if (xmlFiles.length > 0 && xslFiles.length > 0) {
      try {
          const xml = await loadXMLDoc(xmlFiles[0]);
          const xsl = await loadXMLDoc(xslFiles[0]);
          
          const contentDiv = document.getElementById("content");
          contentDiv.innerHTML = ""; // クリア

          if (window.ActiveXObject || "ActiveXObject" in window) {
              // IE Legacy support
              const ex = xml.transformNode(xsl);
              contentDiv.innerHTML = ex;
              // 変換後にスタイル修正を実行
              forceWrapStyles();
          } else if (document.implementation && document.implementation.createDocument) {
              // ポリフィル(WASM)の準備完了を待つ
              if (window.xsltPolyfillReady) await window.xsltPolyfillReady();
              const xsltProcessor = new XSLTProcessor();
              xsltProcessor.importStylesheet(xsl);
              const resultDocument = xsltProcessor.transformToFragment(xml, document);
              contentDiv.appendChild(resultDocument);
              
              // 変換後にスタイル修正を実行
              forceWrapStyles();
          }
      } catch (error) {
          console.error("Error displaying XML:", error);
          alert("XMLの表示に失敗しました: " + (error && error.message ? error.message : error));
      }
  } else {
      alert("Please drop a folder containing both XML and XSL files.");
  }
}

function handleDragOver(event) {
  event.preventDefault();
}

// 変換後の幅から A4 の縦/横を判定して @page を差し込む
function applyPageSize() {
    const content = document.getElementById("content");
    let maxWidth = 0;
    for (const child of content.children) {
        maxWidth = Math.max(maxWidth, child.getBoundingClientRect().width);
    }
    // A4縦=約794px / 横=約1123px（96dpi）。中間の1000pxで判定
    const orientation = maxWidth > 1000 ? "landscape" : "portrait";

    let style = document.getElementById("dynamic-page-style");
    if (!style) {
        style = document.createElement("style");
        style.id = "dynamic-page-style";
        document.head.appendChild(style);
    }
    style.textContent = `@page { size: A4 ${orientation}; margin: 0; }`;
}

document.getElementById('drop_zone').addEventListener('dragover', handleDragOver, false);
document.getElementById('drop_zone').addEventListener('drop', handleDrop, false);
