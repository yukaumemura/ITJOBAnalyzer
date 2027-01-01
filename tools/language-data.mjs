// Derive the server whitelist and the optional PostgreSQL seed offline.
import {readFileSync,writeFileSync} from 'node:fs'
import {skills} from '../public/skill-catalog.js'
import {source39} from '../public/programming-languages.js'
const options=new URL('../lib/member-options.json',import.meta.url)
const memberOptions=JSON.parse(readFileSync(options))
memberOptions.skill=skills.map(x=>x.id)
writeFileSync(options,JSON.stringify(memberOptions,null,2)+'\n')
const quote=x=>"'"+x.replaceAll("'","''")+"'"
const rows=skills.map(x=>'  ('+quote(x.id)+', '+quote(x.name)+', '+quote(x.kind)+')').join(',\n')
writeFileSync(new URL('../integration/languages.sql',import.meta.url),
  '-- Sample dictionary for job_analytics.skill, after schema.sql. Existing records are retained.\n'+
  '-- Adapted A-Z programming language names from Japanese Wikipedia contributors, '+source39+' (CC BY-SA 4.0).\n'+
  'INSERT INTO job_analytics.skill (id, name, kind) VALUES\n'+rows+'\nON CONFLICT (id) DO NOTHING;\n')

