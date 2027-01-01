// Reviewed snapshots. Keep period, coverage and missing fields with each source.
// No statistics are inferred from the site's fictional postings.
export const labor = [
  {
    region:'愛知県', code:'23', period:'2026-10', jobs:2892, seekers:2023, newJobs:892, applicants:309,
    url:'https://jsite.mhlw.go.jp/aichi-roudoukyoku/content/contents/002905418.pdf#page=2',
    lastYear:{period:'2025-10',jobs:2937,seekers:1818,url:'https://jsite.mhlw.go.jp/aichi-roudoukyoku/content/contents/002470981.pdf#page=2'},
    previous:{period:'2026-09',jobs:2966,seekers:1985,newJobs:1191,applicants:260,url:'https://jsite.mhlw.go.jp/aichi-roudoukyoku/content/contents/002860879.pdf#page=2'},
    source:'愛知労働局「求人・求職バランスシート」'
  },
  {
    region:'東京都', code:'13', period:'2026-10', jobs:21197, seekers:8237, newJobs:null, applicants:null,
    url:'https://jsite.mhlw.go.jp/tokyo-roudoukyoku/content/contents/002911601.pdf#page=10',
    lastYear:{period:'2025-10',jobs:20866,seekers:7653,url:'https://jsite.mhlw.go.jp/tokyo-roudoukyoku/content/contents/002493452.pdf#page=29'},
    source:'東京労働局「主な職業別常用有効求人求職状況」'
  }
]
export const definitionsURL='https://www.mhlw.go.jp/toukei/itiran/roudou/koyou/ippan/detail/01.html'
export const privateSurvey = [
  {date:'2026-11-01',total:670,skills:{AWS:152,Python:99,TypeScript:91,Java:67,JavaScript:31},remote:70,salaries:662,median:550,url:'https://offers.jp/jobs/data/2026-11'},
  {date:'2026-12-01',total:660,skills:{AWS:146,Python:96,TypeScript:90,Java:67,JavaScript:32},remote:74,salaries:652,median:550,url:'https://offers.jp/jobs/data/2026-12'}
]
export const checked='2026-12-24'
export const baseline={
  checked, labor, privateSurvey,
  summary:'愛知県のIT職は、前年同月に比べて有効求人が45人分減り、有効求職者が205人増えました。東京都は有効求人と有効求職者がともに増えています。両地域で求職者1人あたりの求人が減りました。',
  skillsNote:'Javaは両月とも67件です。求人全体が670件から660件に減ったため、割合は10.00%から10.15%に上がりました。AWSは152件から146件に減り、割合も下がりました。',
  notes:[]
}
