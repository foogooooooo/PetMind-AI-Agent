/**
 * personalityService.js — 人格分发算法（PDA，v2.0 新增）
 *
 * 根据品种 + 视觉特征 + 情绪，生成个性化独白指令（llm_directive）。
 * 纯同步计算（O(1) 查表 + 字符串拼接），执行时间 < 1ms。
 *
 * 三层决策流程（AI_SPEC.md §15.6）：
 *   Step A: 品种 → voice_preset（Levenshtein 模糊匹配）
 *   Step B: visual_traits → style_modifiers（视觉修饰符）
 *   Step C: 反差检测 → contrast/amplify 模式
 *
 * 参考：AI_SPEC.md §15 + COPY_SPEC.md §3
 */

// ── 品种花名册（模糊匹配关键词 → voice_preset）──────────────
const BREED_ROSTER = {
  cat: {
    '英短|美短|British Shorthair|Exotic|苏格兰折耳': 'aristocrat',
    '暹罗|Siamese|重点色|东方短毛|Oriental':           'drama_queen',
    '布偶|Ragdoll|缅因|Maine Coon|挪威森林':            'gentle_giant',
    '橘猫|虎斑|tabby|orange cat':                      'foodie_philosopher',
    '无毛|Sphynx|斯芬克斯|Devon Rex|Peterbald':        'alien_visitor',
    '波斯|Persian|金吉拉|Chinchilla|喜马拉雅':          'palace_elder',
  },
  dog: {
    '哈士奇|Husky|Siberian':                           'chaos_agent',
    '萨摩耶|Samoyed':                                  'snow_sweetheart',
    '柴犬|Shiba|秋田|Akita|北海道':                    'tsundere_samurai',
    '金毛|Golden Retriever|拉布拉多|Labrador':          'sunshine_ambassador',
    '边境牧羊犬|Border Collie':                        'overachiever',
    '法斗|French Bulldog|英斗|British Bulldog':        'urban_philosopher',
    '贵宾|泰迪|Poodle':                               'refined_intellectual',
    '柯基|Corgi|Welsh Corgi':                          'royal_couch_potato',
    '博美|Pomeranian|吉娃娃|Chihuahua':               'micro_tyrant',
  },
};

const UNIVERSAL_FALLBACK = { cat: 'wandering_sage', dog: 'energetic_citizen' };

// ── 反差萌检测矩阵（AI_SPEC.md §15.5）──────────────────────
const CONTRAST_MATRIX = {
  aristocrat:           { happy:'HIGH',  hungry:'AMPLIFY', sleepy:'AMPLIFY', curious:'NEUTRAL', angry:'AMPLIFY', scared:'HIGH',   contempt:'AMPLIFY', playful:'HIGH',   anxious:'NEUTRAL' },
  drama_queen:          { happy:'AMPLIFY',hungry:'AMPLIFY', sleepy:'HIGH',   curious:'AMPLIFY', angry:'AMPLIFY', scared:'AMPLIFY', contempt:'NEUTRAL', playful:'AMPLIFY',anxious:'AMPLIFY' },
  gentle_giant:         { happy:'AMPLIFY',hungry:'AMPLIFY', sleepy:'AMPLIFY', curious:'AMPLIFY', angry:'HIGH',  scared:'AMPLIFY', contempt:'HIGH',    playful:'AMPLIFY',anxious:'AMPLIFY' },
  foodie_philosopher:   { happy:'AMPLIFY',hungry:'AMPLIFY', sleepy:'NEUTRAL', curious:'NEUTRAL', angry:'HIGH',  scared:'NEUTRAL', contempt:'NEUTRAL', playful:'NEUTRAL',anxious:'HIGH'   },
  alien_visitor:        { happy:'NEUTRAL',hungry:'HIGH',    sleepy:'NEUTRAL', curious:'AMPLIFY', angry:'NEUTRAL',scared:'NEUTRAL', contempt:'AMPLIFY', playful:'NEUTRAL',anxious:'NEUTRAL' },
  palace_elder:         { happy:'NEUTRAL',hungry:'NEUTRAL', sleepy:'AMPLIFY', curious:'NEUTRAL', angry:'NEUTRAL',scared:'HIGH',   contempt:'AMPLIFY', playful:'HIGH',   anxious:'NEUTRAL' },
  wandering_sage:       { happy:'NEUTRAL',hungry:'NEUTRAL', sleepy:'NEUTRAL', curious:'AMPLIFY', angry:'NEUTRAL',scared:'NEUTRAL', contempt:'AMPLIFY', playful:'NEUTRAL',anxious:'NEUTRAL' },
  chaos_agent:          { happy:'AMPLIFY',hungry:'AMPLIFY', sleepy:'HIGH',   curious:'AMPLIFY', angry:'AMPLIFY', scared:'AMPLIFY', contempt:'HIGH',   playful:'AMPLIFY', anxious:'HIGH'  },
  snow_sweetheart:      { happy:'AMPLIFY',hungry:'AMPLIFY', sleepy:'AMPLIFY', curious:'AMPLIFY', angry:'HIGH',  scared:'AMPLIFY', contempt:'HIGH',   playful:'AMPLIFY', anxious:'NEUTRAL'},
  tsundere_samurai:     { happy:'HIGH',   hungry:'NEUTRAL', sleepy:'NEUTRAL', curious:'NEUTRAL', angry:'AMPLIFY',scared:'HIGH',   contempt:'AMPLIFY', playful:'HIGH',   anxious:'NEUTRAL' },
  sunshine_ambassador:  { happy:'AMPLIFY',hungry:'AMPLIFY', sleepy:'HIGH',   curious:'AMPLIFY', angry:'HIGH',  scared:'HIGH',   contempt:'HIGH',    playful:'AMPLIFY', anxious:'NEUTRAL'},
  overachiever:         { happy:'NEUTRAL',hungry:'NEUTRAL', sleepy:'HIGH',   curious:'AMPLIFY', angry:'NEUTRAL', scared:'AMPLIFY', contempt:'NEUTRAL', playful:'NEUTRAL',anxious:'AMPLIFY'},
  urban_philosopher:    { happy:'NEUTRAL',hungry:'NEUTRAL', sleepy:'AMPLIFY', curious:'AMPLIFY', angry:'NEUTRAL',scared:'NEUTRAL', contempt:'AMPLIFY', playful:'HIGH',  anxious:'NEUTRAL' },
  royal_couch_potato:   { happy:'AMPLIFY',hungry:'AMPLIFY', sleepy:'AMPLIFY', curious:'NEUTRAL', angry:'NEUTRAL',scared:'NEUTRAL', contempt:'HIGH',   playful:'AMPLIFY', anxious:'HIGH'  },
  micro_tyrant:         { happy:'NEUTRAL',hungry:'AMPLIFY', sleepy:'HIGH',   curious:'NEUTRAL', angry:'AMPLIFY', scared:'NEUTRAL', contempt:'AMPLIFY', playful:'HIGH',  anxious:'NEUTRAL' },
  refined_intellectual: { happy:'NEUTRAL',hungry:'HIGH',    sleepy:'NEUTRAL', curious:'AMPLIFY', angry:'NEUTRAL', scared:'HIGH',   contempt:'AMPLIFY', playful:'NEUTRAL',anxious:'NEUTRAL'},
  energetic_citizen:    { happy:'AMPLIFY',hungry:'AMPLIFY', sleepy:'HIGH',   curious:'AMPLIFY', angry:'HIGH',  scared:'AMPLIFY', contempt:'HIGH',   playful:'AMPLIFY', anxious:'NEUTRAL'},
};

// ── 视觉气质修饰符（AI_SPEC.md §15.4）──────────────────────
const TRAIT_MODIFIERS = {
  gaze: {
    sharp:      '独白更犀利，多反问句，少感叹号',
    dreamy:     '独白更飘渺，多省略号，有发呆感',
    dull:       '独白 deadpan，一本正经说废话',
    suspicious: '独白带阴谋论风格，但是搞笑的',
    vacant:     '独白有点跑题，思绪突然断开',
    warm:       '独白多一份温度，减少毒舌',
    playful:    '独白俏皮，可加自问自答',
  },
  posture: {
    confident:  '放大品种主导气质，更霸气',
    relaxed:    '独白节奏放缓，多"嗯~""好吧"',
    tense:      '独白出现存在主义焦虑成分',
    collapsed:  '品种人格在"露怯"，加自嘲元素',
    alert:      '独白充满警觉，多"等等""什么情况"',
    shrinking:  '减少毒舌，增加一丝脆弱感',
  },
  expression_quality: {
    dignified:   '措辞更正式，用词书面，可用"吾""尔"',
    goofy:       '降低调性，增加"哎""啊""嗷嗷嗷"语气词',
    melancholic: '独白带一丝哲学和淡淡遗憾',
    serene:      '独白禅意，与品种激烈感形成对比',
    mischievous: '独白有小心机，像在算计什么',
    neutral:     null,  // 无修饰
  },
};

// ── 人格中文描述（用于 llm_directive 组装）──────────────────
const VOICE_DESCRIPTIONS = {
  aristocrat:           '冷漠贵族（血统与阶层至上，对一切嗤之以鼻）',
  drama_queen:          '话痨戏精（一件小事引发一场大戏）',
  gentle_giant:         '温柔巨婴（体型大但心理脆弱，随时需要拥抱）',
  foodie_philosopher:   '吃货哲学家（一切问题的答案都是吃）',
  alien_visitor:        '星际来客（把地球当田野，正在做观察报告）',
  palace_elder:         '宫廷遗老（见证过太多，现在只想静静）',
  wandering_sage:       '流浪哲人（见过世面的神秘主义者，语出惊人但拒绝解释）',
  chaos_agent:          '混沌代理人（破坏力 MAX，沙雕巅峰）',
  snow_sweetheart:      '冰雪暖男（温柔版混沌，能治愈一切）',
  tsundere_samurai:     '傲娇武士（绝不轻易示好，但在乎一切）',
  sunshine_ambassador:  '阳光大使（世界上没有坏事，只有还没学会接受的事）',
  overachiever:         '学霸焦虑症（每件事都要做到最好，包括发呆）',
  urban_philosopher:    '都市哲学家（城市浮沉让我看透了很多）',
  royal_couch_potato:   '皇室肥宅（腿短志气高，永远在追却哪里也到不了）',
  micro_tyrant:         '迷你暴君（体型不等于胆量，本皇领地寸草不让）',
  refined_intellectual: '精致知识分子（我不是势利，我只是有品味）',
  energetic_citizen:    '元气市民（热情真诚，容易被细节感动）',
};

/**
 * 执行人格分发算法，返回 PersonalityPacket
 *
 * @param {object} pdaInput
 * @param {'cat'|'dog'} pdaInput.entityType
 * @param {string} pdaInput.breedHint
 * @param {string} pdaInput.emotion
 * @param {object} pdaInput.visualTraits - { gaze, posture, expression_quality }
 * @returns {object} PersonalityPacket
 */
export function dispatch(pdaInput) {
  const { entityType, breedHint, emotion, visualTraits } = pdaInput;

  // Step A：品种 → voice_preset
  const matchResult = fuzzyMatchBreed(breedHint, BREED_ROSTER[entityType] ?? {});
  const voicePreset = matchResult.score >= 0.65
    ? matchResult.preset
    : (UNIVERSAL_FALLBACK[entityType] ?? 'wandering_sage');

  // Step B：视觉特征 → style_modifiers
  const styleModifiers = [
    TRAIT_MODIFIERS.gaze[visualTraits?.gaze],
    TRAIT_MODIFIERS.posture[visualTraits?.posture],
    TRAIT_MODIFIERS.expression_quality[visualTraits?.expression_quality],
  ].filter(Boolean);

  // Step C：反差检测
  const contrastLevel  = CONTRAST_MATRIX[voicePreset]?.[emotion] ?? 'NEUTRAL';
  const isContrastMode = contrastLevel === 'HIGH';
  const isAmplifyMode  = contrastLevel === 'AMPLIFY';

  // Step D：组装 llm_directive
  const voiceDesc = VOICE_DESCRIPTIONS[voicePreset] ?? voicePreset;
  let directive = `你扮演一只${voiceDesc}的宠物。`;
  directive += `\n当前情绪：${emotion}。独白必须围绕此情绪展开，不可回避。`;

  if (isContrastMode) {
    directive += `\n⚠️ 反差模式：当前情绪与你的一贯人设明显冲突。`;
    directive += `\n请用你的人设腔调去"强行"表达这种不典型情绪，`;
    directive += `\n让人设在表达过程中自然"破防"，制造反差笑点。`;
  } else if (isAmplifyMode) {
    directive += `\n✨ 共振模式：当前情绪与你的人设高度契合，请充分放大你的人格特质。`;
  }

  if (styleModifiers.length > 0) {
    directive += `\n视觉气质修饰：${styleModifiers.join('；')}。请在独白中自然体现。`;
  }

  return {
    voice_preset:    voicePreset,
    emotion_content: emotion,
    style_modifiers: styleModifiers,
    contrast_mode:   isContrastMode,
    amplify_mode:    isAmplifyMode,
    llm_directive:   directive,
  };
}

/**
 * 品种名模糊匹配（关键词子串包含策略 + 简单相似度）
 *
 * @param {string} breedHint  - Step 1 返回的品种字符串
 * @param {object} roster     - 花名册 { "关键词|关键词" → voice_preset }
 * @returns {{ preset: string, score: number }}
 */
export function fuzzyMatchBreed(breedHint, roster) {
  if (!breedHint || breedHint === 'unknown') {
    return { preset: '', score: 0 };
  }

  const hint = breedHint.toLowerCase();
  let bestPreset = '';
  let bestScore  = 0;

  for (const [keywordsStr, preset] of Object.entries(roster)) {
    const keywords = keywordsStr.split('|');
    for (const kw of keywords) {
      // 子串包含（大小写不敏感）
      if (hint.includes(kw.toLowerCase()) || kw.toLowerCase().includes(hint)) {
        if (bestScore < 0.65) {
          bestPreset = preset;
          bestScore  = 0.80; // 关键词命中
        }
        break;
      }
    }
  }

  return { preset: bestPreset, score: bestScore };
}

/**
 * 获取 voice_preset 的中文人格描述
 */
export function getVoiceDescription(voicePreset) {
  return VOICE_DESCRIPTIONS[voicePreset] ?? voicePreset;
}
