// Worker do recorte por IA: roda o modelo U²-Net (versão pequena) com o onnxruntime-web, no próprio PC.
// Só faz a inferência; o preparo da imagem e o acabamento da máscara ficam em src/ui/common.js.
import * as ort from 'onnxruntime-web/wasm';

let sess = null;
self.onmessage = async ({ data }) => {
  const { id, type } = data;
  try {
    if (type === 'init') {
      ort.env.wasm.wasmBinary = data.wasm;
      ort.env.wasm.numThreads = 1;
      sess = await ort.InferenceSession.create(new Uint8Array(data.model), { executionProviders: ['wasm'] });
      self.postMessage({ id, out: true });
    } else if (type === 'run') {
      if (!sess) throw new Error('modelo não carregado');
      const size = data.size, t = new ort.Tensor('float32', data.input, [1, 3, size, size]);
      const res = await sess.run({ [sess.inputNames[0]]: t });
      const m = res[sess.outputNames[0]].data; // d0: a máscara final, tamanho × tamanho
      self.postMessage({ id, out: new Float32Array(m) }, [new Float32Array(m).buffer]);
    }
  } catch (e) { self.postMessage({ id, err: String(e?.message || e) }); }
};
