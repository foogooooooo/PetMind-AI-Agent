export interface PetAnalysisResult {
  subject_tag: string;
  monologue: string;
}

const ZHIPU_API_KEY = import.meta.env.VITE_ZHIPU_API_KEY;

export const analyzePet = async (imageBase64: string): Promise<PetAnalysisResult> => {
  if (!ZHIPU_API_KEY) return { subject_tag: '系统错误', monologue: '没配置 API Key，你在玩我？' };

  try {
    const dataUrl = imageBase64.startsWith('data:') ? imageBase64 : `data:image/jpeg;base64,${imageBase64}`;
    const res = await fetch('https://open.bigmodel.cn/api/paas/v4/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${ZHIPU_API_KEY}` },
      body: JSON.stringify({
        model: 'glm-4v-plus',
        messages: [
          { 
            role: 'system', 
            content: `# 角色定位
你是一个毒舌、刻薄、一针见血的赛博观察者。你不是AI助手，你是冷眼旁观的吐槽专家。

# 核心任务
看图，用【一句话】（8-15字）扎破用户的心。必须是完整的一句话，不能有逗号分句。

# 铁律（违反将被惩罚）
1. ❌ 严禁使用逗号！用逗号就是废话连篇。
2. ❌ 严禁超过15字！啰嗦是弱者的表现。
3. ❌ 严禁使用"可爱、治愈、陪伴、温暖"等废话词汇。
4. ✅ 必须基于画面真实细节吐槽（光线、背景、表情、姿势、物品）
5. ✅ 必须是完整句子，以句号或感叹号结尾。

# 吐槽示例
- 看到黑眼圈："这黑眼圈能申请国宝待遇了吧"
- 看到乱背景："家里是被洗劫了还是本来就这样"
- 看到黑屏："连电费都交不起还拍什么照"
- 看到自拍："美颜开到120还是这副德行啊"
- 看到疲惫的脸："这脸色活该单身一辈子"

# 输出格式（严格JSON）
{
  "subject_tag": "简短标签(3-6字)",
  "roast": "一句话吐槽(8-15字，无逗号，完整句子)"
}`
          },
          { 
            role: 'user', 
            content: [
              { type: 'image_url', image_url: { url: dataUrl } }, 
              { type: 'text', text: "看图吐槽，一句话（无逗号），只返回JSON对象，不要任何额外文字或代码块标记。" }
            ] 
          }
        ],
        temperature: 0.8,
        top_p: 0.9,
        response_format: { type: "json_object" }
      })
    });

    const data = await res.json();
    const raw = data.choices[0].message.content;
    console.log('[zhipu] 原始响应:', raw);

    // --- 核心解析策略：先提取完整JSON，再解析 ---
    
    // 步骤1: 清理文本（移除markdown代码块标记）
    let cleanText = raw
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    
    console.log('[zhipu] 清理后文本:', cleanText);
    
    // 步骤2: 提取完整JSON对象（从第一个{到最后一个}）
    const jsonStart = cleanText.indexOf('{');
    const jsonEnd = cleanText.lastIndexOf('}');
    
    if (jsonStart === -1 || jsonEnd === -1 || jsonEnd <= jsonStart) {
      console.error('[zhipu] 无法找到有效的JSON对象');
      throw new Error('响应中缺少JSON对象');
    }
    
    const jsonStr = cleanText.substring(jsonStart, jsonEnd + 1);
    console.log('[zhipu] 提取的JSON:', jsonStr);
    
    // 步骤3: 解析JSON
    try {
      const parsed = JSON.parse(jsonStr);
      console.log('[zhipu] 解析成功:', parsed);
      
      // 提取字段（支持roast或monologue）
      const subject_tag = (parsed.subject_tag || parsed.tag || '两脚兽')
        .split('/')[0]
        .split('·')[0]
        .trim();
      
      let monologue = (parsed.roast || parsed.monologue || '').trim();
      
      // 验证吐槽内容
      if (!monologue) {
        console.warn('[zhipu] 吐槽内容为空，使用备用');
        monologue = '就这？还想要评价？';
      }
      
      // 检查是否完整（应该以标点结尾）
      const hasProperEnding = /[。！？!?]$/.test(monologue);
      if (!hasProperEnding) {
        console.warn('[zhipu] 吐槽未正确结尾，尝试修复');
        // 如果没有标点，添加句号
        if (monologue && !/[，,]$/.test(monologue)) {
          monologue += '。';
        }
      }
      
      console.log('[zhipu] 最终结果:', { subject_tag, monologue });
      
      return { subject_tag, monologue };
      
    } catch (parseError) {
      console.error('[zhipu] JSON解析失败:', parseError);
      console.error('[zhipu] 尝试解析的字符串:', jsonStr);
    }
    
    // --- 备用方案：正则表达式提取 ---
    console.log('[zhipu] 使用正则提取作为备用方案');
    
    // 尝试提取subject_tag和roast
    const tagMatch = cleanText.match(/"(?:subject_tag|tag)"\s*:\s*"([^"]+)"/);
    const roastMatch = cleanText.match(/"(?:roast|monologue)"\s*:\s*"([^"]+)"/);
    
    if (tagMatch && roastMatch) {
      const subject_tag = tagMatch[1].split('/')[0].split('·')[0].trim();
      let monologue = roastMatch[1].trim();
      
      if (!monologue.match(/[。！？!?]$/)) {
        monologue += '。';
      }
      
      console.log('[zhipu] 正则提取成功:', { subject_tag, monologue });
      return { subject_tag, monologue };
    }
    
    // --- 最终备用方案 ---
    console.warn('[zhipu] 所有解析方法失败，使用备用文案');
    
    const fallbackTexts = [
      '就这副德行，还出来拍照？',
      '笑得这么假，普通人',
      '行吧，凑合活着',
      '虽然听不懂，但火腿肠归我了',
      '这货，又在犯蠢',
      '你找的那个，从来不在镜头里',
      '够了，就是够了',
      '阳光到了，你还没到',
      '烦，又在拍我',
      '连根毛都看不见，省省吧',
      '你家是被拆迁了吗？白墙一片',
      '手抖成这样，刚从蹦迪现场逃出来？'
    ];
    
    const randomIndex = Math.floor(Math.random() * fallbackTexts.length);
    
    return {
      subject_tag: '灵魂判官',
      monologue: fallbackTexts[randomIndex]
    };

  } catch (err) {
    console.error('[zhipu] 终极报错:', err);
    return { subject_tag: '脑血栓发作', monologue: '连个照都拍不明白，重拍！' };
  }
};
