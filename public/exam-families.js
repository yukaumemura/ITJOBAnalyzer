// Catalogue labels and search hints. Codes are distinct from skill / spoken language IDs.
// A certificate on a posting is explicit sample metadata, never inferred from a member.
const code=[
 ['langc','C言語プログラミング能力認定試験','lang-c','C言語認定|サーティファイ C言語'],
 ['cla','CLA（C言語）','lang-c','C Certified Associate Programmer'],
 ['cpa','CPA（C++）','cplusplus','C++ Certified Associate Programmer|CPP Associate'],
 ['cpp-exam','CPP（C++）','cplusplus','C++ Certified Professional Programmer'],
 ['langjava','Javaプログラミング能力認定試験','java','Java™プログラミング能力認定試験|サーティファイ Java'],
 ['javab','Oracle Certified Java Programmer, Bronze SE','java','Java Bronze|Javaブロンズ|OCJ-P Bronze'],
 ['javas','Oracle Certified Java Programmer, Silver SE 17','java','Java Silver|Javaシルバー|OCJ-P Silver'],
 ['javag','Oracle Certified Java Programmer, Gold SE 17','java','Java Gold|Javaゴールド|OCJ-P Gold'],
 ['js-cert','CIW JavaScript Specialist','javascript','JavaScript認定|JS認定|ジャバスクリプト'],
 ['py','Python 3 エンジニア認定基礎','python','Python 3 エンジニア認定基礎試験|Python基礎|パイソン基礎'],
 ['py-practice','Python 3 エンジニア認定実践試験','python','Python実践|パイソン実践'],
 ['py-data','Python 3 エンジニア認定データ分析試験','python','Pythonデータ分析|パイソンデータ分析'],
 ['py-applied','Python 3 エンジニア認定データ分析実践試験','python','Pythonデータ分析実践'],
 ['ruby-s','Ruby技術者認定試験 Silver','ruby','Ruby Silver|Ruby Association Certified Ruby Programmer Silver|ルビーシルバー'],
 ['ruby-g','Ruby技術者認定試験 Gold','ruby','Ruby Gold|Ruby Association Certified Ruby Programmer Gold|ルビーゴールド'],
 ['php8','PHP8技術者認定初級試験','php','PHP初級|PHP技術者認定初級試験'],
 ['vba-b','VBAエキスパート Excel VBA ベーシック','vba','Excel VBA Basic|VBAベーシック|エクセルマクロ'],
 ['vba-s','VBAエキスパート Excel VBA スタンダード','vba','Excel VBA Standard|VBAスタンダード|エクセルマクロ']
]
const speech=[
 ['jlpt1','日本語能力試験（JLPT）N1','ja','日本語 N1|JLPT N1|日本語能力試験N1'],
 ['jlpt2','日本語能力試験（JLPT）N2','ja','日本語 N2|JLPT N2|日本語能力試験N2'],
 ['jlpt3','日本語能力試験（JLPT）N3','ja','日本語 N3|JLPT N3|日本語能力試験N3'],
 ['toeic','TOEIC Listening & Reading Test','en','TOEIC|TOEIC L&R|トーイック'],
 ['toeic-sw','TOEIC Speaking & Writing Tests','en','TOEIC S&W|トーイック スピーキング'],
 ['toefl','TOEFL iBT','en','TOEFL|トーフル'],
 ['ielts','IELTS','en','アイエルツ'],
 ['eiken2','実用英語技能検定 2級','en','英検2級|英検２級'],
 ['eiken-pre1','実用英語技能検定 準1級','en','英検準1級'],
 ['eiken1','実用英語技能検定 1級','en','英検1級'],
 ['topik1','韓国語能力試験（TOPIK I）','ko','TOPIK1|トピック I|韓国語能力試験 I'],
 ['topik2','韓国語能力試験（TOPIK II）','ko','TOPIK2|トピック II|韓国語能力試験 II'],
 ['hsk4','漢語水平考試（HSK） 4級','zh','漢語水平考試 4級|HSK4'],
 ['hsk5','漢語水平考試（HSK） 5級','zh','漢語水平考試 5級|HSK5'],
 ['hsk6','漢語水平考試（HSK） 6級','zh','漢語水平考試 6級|HSK6'],
 ['ru3','ロシア語能力検定試験 3級','ru','露検3級|ロシア語検定3級'],
 ['delf-b2','DELF B2','fr','フランス語資格試験|デルフ'],
 ['dele-b2','DELE B2','es','スペイン語検定 DELE|デレ'],
 ['goethe-b2','Goethe-Zertifikat B2','de','ゲーテ ドイツ語検定 B2|ゲーテ B2']
]
const build=(rows,kind)=>rows.map(([id,name,subject,terms])=>({id,name,subject,kind,type:'資格',aliases:terms.split('|')}))
export const programmingExams=build(code,'codeExam')
export const spokenExams=build(speech,'spokenExam')
export const newExams=[...programmingExams,...spokenExams].filter(x=>x.id!=='py')
const credentials = [
  ['fe', '基本情報技術者'],
  ['ap', '応用情報技術者'],
  ['aws', 'AWS 認定 SAA'],
  ['ccna', 'CCNA'],
  ['lin', 'LinuC レベル1'],
  ['db', 'ORACLE MASTER Silver'],
  ['test', 'JSTQB Foundation Level'],
  ['sec', '情報セキュリティマネジメント'],
  ['py', 'Python 3 エンジニア認定基礎'],
  ['car', '普通自動車第一種免許'],
  ['electric', '第二種電気工事士'],
  ['radio', '第一級陸上特殊無線技士'],
].map(([id, name], i) => ({ id, name, type: i < 9 ? '資格' : '免許' })).concat(newExams.map(({id,name,type})=>({id,name,type})))
export const oldNames = Object.fromEntries(credentials.map((c) => [c.id, c.name]))
