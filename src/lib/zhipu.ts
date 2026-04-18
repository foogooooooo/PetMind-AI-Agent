export interface PetAnalysisResult {
  subject_tag: string;
  monologue: string;
}

const COZE_API_KEY = import.meta.env.VITE_COZE_API_KEY;
const WORKFLOW_ID  = '7610830089438445583';

// Step 1：上传图片，返回 file_id
async function uploadImageToCoze(imageBase64: string): Promise<string> {
  // 从 data URL 中提取 MIME 类型和纯 base64
  const match = imageBase64.match(/^data:(image\/\w+);base64,(.+)$/);
  const mimeType  = match ? match[1] : 'image/jpeg';
  const pureBase64 = match ? match[2] : imageBase64;

  // base64 → Blob → FormData
  const byteString = atob(pureBase64);
  const bytes = new Uint8Array(byteString.length);
  for (let i = 0; i < byteString.length; i++) {
    bytes[i] = byteString.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });

  const form = new FormData();
  form.append('file', blob, 'photo.jpg');

  const res = await fetch('https://api.coze.cn/v1/files/upload', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${COZE_API_KEY}`,
      // Content-Type 不能手动设置，浏览器会自动补 multipart boundary
    },
    body: form,
  });

  const data = await res.json();
  console.log('[coze/upload] 响应:', JSON.stringify(data));

  if (data.code !== 0 || !data.data?.id) {
    throw new Error(`文件上传失败 code=${data.code} msg=${data.msg}`);
  }

  return data.data.id as string;
}

// Step 2：调用工作流，传 file_id
async function runWorkflow(fileId: string): Promise<string> {
  const res = await fetch('https://api.coze.cn/v1/workflow/run', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${COZE_API_KEY}`,
    },
    body: JSON.stringify({
      workflow_id: WORKFLOW_ID,
      parameters: { input: { type: 'image', file_id: fileId } },
    }),
  });

  const data = await res.json();
  console.log('[coze/workflow] 完整响应:', JSON.stringify(data));

  if (data.code !== 0) {
    throw new Error(`工作流调用失败 code=${data.code} msg=${data.msg}`);
  }

  // 扣子返回格式：data.data 是 JSON 字符串，output 字段是最终文案
  if (data.data) {
    try {
      const parsed = JSON.parse(data.data);
      return parsed.data || parsed.output || '';
    } catch {
      return data.data;
    }
  }

  return '';
}

export const analyzePet = async (imageBase64: string): Promise<PetAnalysisResult> => {
  if (!COZE_API_KEY) {
    return { subject_tag: '', monologue: '没配置 API Key，你在玩我？' };
  }

  try {
    const dataUrl = imageBase64.startsWith('data:')
      ? imageBase64
      : `data:image/jpeg;base64,${imageBase64}`;

    console.log('[coze] Step 1: 上传图片...');
    const fileId = await uploadImageToCoze(dataUrl);
    console.log('[coze] file_id:', fileId);

    console.log('[coze] Step 2: 调用工作流...');
    const output = await runWorkflow(fileId);
    console.log('[coze] 最终输出:', output);

    return {
      subject_tag: '',
      monologue: output || '……（它看了你一眼，沉默了）',
    };

  } catch (err) {
    console.error('[coze] 报错:', err);
    return { subject_tag: '', monologue: '……（它看了你一眼，沉默了）' };
  }
};
