// One name table for the picker, old records and exact job-skill matching.
// Do not strip punctuation: C, C#, C++ and the different SQL dialects are distinct.
export const skillKey=value=>String(value).normalize('NFKC').trim().toLowerCase().replace(/\s+/g,'')
export const careerAliases={
 'TRON (μITRON / T-Kernel)':['TRON','TRON (μITRON)','μITRON','T-Kernel'],
 'メインフレーム (IBM z / 富士通 / NEC)':['メインフレーム','IBM z','汎用機'],
 'IBM i (AS/400)':['IBM i','AS/400'],'z/OS (メインフレーム)':['z/OS'],
 'Red Hat Enterprise Linux':['RHEL'],'MUMPS (医療系)':['MUMPS'],
 'Shell Script':['シェルスクリプト'],'バッチファイル':['Windows バッチ'],
 'VBA':['Visual Basic for Applications'],'Apex (Salesforce)':['Apex'],'ラダー言語 (PLC)':['ラダー言語'],
 'Oracle':['Oracle Database'],'SQL Server':['Microsoft SQL Server'],'DynamoDB':['Amazon DynamoDB'],
 'Microsoft Access':['Access'],'GCP':['Google Cloud Platform','Google Cloud'],
 'AWS':['Amazon Web Services'],'Azure':['Microsoft Azure'],'ECS/EKS':['Amazon ECS','Amazon EKS','ECS','EKS'],
 'Apache':['Apache HTTP Server'],'Apache Tomcat':['Tomcat'],'IIS':['Microsoft IIS'],
 'Kafka':['Apache Kafka'],'HULFT (ファイル転送)':['HULFT'],
 'VS Code':['Visual Studio Code'],'Teams':['Microsoft Teams'],'Zoom':['Zoom Meetings'],
 'Subversion':['SVN'],'FileZilla':['FileZilla Client'],'Excel':['Microsoft Excel'],
 'Googleスプレッドシート':['Google Sheets'],'GAS':['Google Apps Script'],
 'CAN / CAN-FD':['CAN','CAN-FD','CAN FD','CAN/CANFD'],
 'CANoe / CANalyzer':['CANoe','CANalyzer','CANoe / CANalyzer (車載NW検証)'],
 'SCADA / HMI':['SCADA','HMI'],'ISO 26262':['ISO 26262 (機能安全)'],
 'ルネサス(RX/RL78/RH850)':['ルネサス(RX/RL78)','RX','RL78','RH850'],
 'TI (MSP430/C2000)':['TI','MSP430','C2000'],'dSPACE (HILS)':['dSPACE'],
 'Ethernet AVB/TSN':['Ethernet AVB','TSN'],'回路図CAD (KiCad / OrCAD)':['KiCad','OrCAD'],
 'Cisco IOS':['Cisco'],'Fortinet FortiGate':['FortiGate'],'Palo Alto Networks':['Palo Alto'],
 'Entra ID (Azure AD)':['Microsoft Entra ID','Entra ID','Azure AD','Azure Active Directory'],
 'Load Balancer (F5 BIG-IP / A10)':['F5 BIG-IP','BIG-IP','A10','ロードバランサ','ロードバランサー','Load Balancer'],
 'IPsec / SSL-VPN':['IPsec','SSL-VPN','SSL VPN'],
 'Trend Micro (Apex One / Deep Security)':['Trend Micro','Apex One','Deep Security'],
 'Meraki':['Cisco Meraki'],'ファイアウォール':['Firewall'],'ペネトレーションテスト':['Penetration Test'],
 'CloudWatch':['Amazon CloudWatch','AWS CloudWatch'],'千手 (Senju)':['Senju','千手'],
 'Swagger (OpenAPI)':['OpenAPI','Swagger'],'SAP':['SAP (S/4HANA / ABAP)','SAP S/4HANA','S/4HANA'],
 'WMS（倉庫管理）':['WMS'],'MES（製造実行）':['MES'],'POSシステム':['POSレジシステム','POS'],
 'DICOM (医療画像)':['DICOM'],'HL7 / FHIR (医療情報規格)':['HL7','FHIR','HL7 / FHIR'],
 'EDI':['EDI (流通BMS)','流通BMS'],'OBC 奉行シリーズ':['OBC 奉行'],'弥生会計':['弥生'],
 'Apache Spark':['Spark'],'Hugging Face':['HuggingFace Hub'],'scikit-learn':['sklearn'],'Power BI':['Microsoft Power BI'],'BigQuery':['Google BigQuery'],
 'SWIFT（金融通信）':['SWIFT (金融)','SWIFT通信']
}
// Old combined checkboxes became independent skills. Expand them only on
// an exact match, so entering "Maya" does not imply experience in Blender.
const combined=new Map(['MATLAB / Simulink','OpenGL / Vulkan','Maya / Blender'].map(pair=>[skillKey(pair),pair.split(' / ')]))
const aliasIndex=new Map()
for(const [name,words] of Object.entries(careerAliases)){
 for(const word of words)aliasIndex.set(skillKey(word),name)
}
export function resolveSkillNames(value,source=''){
 const raw=String(value).normalize('NFKC').trim()
 const token=skillKey(raw)
 // Banking network and programming language share letters, not meaning.
 if(token==='swift')return [source==='enterprise'||(source!=='language'&&raw==='SWIFT')?'SWIFT（金融通信）':'Swift']
 return combined.get(token)??[aliasIndex.get(token)??value]
}
export function matchesSkill(name,query){
 if(skillKey(name).includes(query))return true
 if(Object.hasOwn(careerAliases,name)&&careerAliases[name].some(word=>skillKey(word).includes(query)))return true
 return combined.get(query)?.includes(name)??false
}
