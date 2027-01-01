export const vehicles=[
 ['car','車','車種・車名','例 軽自動車'],
 ['bicycle','自転車','種類・車名','例 電動アシスト自転車'],
 ['motorcycle','バイク','車種・車名','例 CB250R'],
 ['moped','原付','車種・車名','例 スーパーカブ50']
]
export const extraKeys={car:'extraCars',bicycle:'extraBicycles',motorcycle:'extraMotorcycles',moped:'extraMopeds'}
export const unitList=(values,id)=>[values,...(values[extraKeys[id]]||[])]
export function permitResult(row){
 if(!row.application)return '未申請'
 for(const state of ['期限終了','利用停止','取消','差し戻し','不許可'])if([row.provider,row.client].includes(state))return state
 const required=[row.provider,row.client].filter(value=>value!=='対象外')
 if(required.length&&required.every(value=>value==='許可済み'))return '許可済み'
 return '申請中'
}
// An unconfigured lot or a lot that does not require permission has no reviewer.
export function parkingPlace(rules,id){
 const lot=rules?.parking?.[id]
 if(lot?.state!=='あり'||lot.permit!=='必要')return ''
 return lot.name||(id==='car'?'駐車場':id==='bicycle'?'駐輪場':'二輪置き場')
}
export function parkingTargets(id,provider,client){
 const providerLot=parkingPlace(provider,id),clientLot=parkingPlace(client,id)
 return providerLot||clientLot?{providerLot,clientLot}:null
}
export const policyKeys=vehicles.map(([id])=>id+'Work')
export const decisions=['未設定','可','不可']
export const facilityStates=['未設定','あり','なし']
export const facilityPermits=['未設定','必要','不要']
export const parkingOptions=['未定','必要','不要']
export function availability(provider,client){
 if(client==='対象外')return provider==='可'?'利用可':provider==='不可'?'利用不可':'未確認'
 if(provider==='不可'||client==='不可')return '利用不可'
 if((provider==='可'||provider==='対象外')&&client==='可')return '利用可'
 return '未確認'
}

// Keep the original flat keys for the first car, motorcycle and bicycle.
export const insuranceDates=[
 ['LiabilityUntil','自賠責保険の有効期限'],
 ['VoluntaryUntil','任意保険の有効期限']
]
export const dimensions=[
 ['LengthMm','全長（縦）','4500'],
 ['WidthMm','全幅（横）','1750'],
 ['HeightMm','全高（高さ）','1550']
]
export function measurement(value,cc=false){
 const text=String(value??'').trim().replace(/[０-９]/g,c=>String(c.charCodeAt(0)-0xff10)).replace('．','.')
 if(text==='')return ''
 const format=cc?/^\d{1,6}(?:\.\d{1,2})?$/:/^\d{1,6}$/
 if(!format.test(text)||(!cc&&Number(text)===0))return null
 return Number(text)
}
export function meters(mm){
 const n=measurement(mm)
 return n?`${(n/1000).toFixed(3)} m`:''
}

export const driveTypes=['普通自動車第一種運転免許','普通自動車第二種運転免許','準中型自動車免許','中型自動車免許','大型自動車免許','普通自動二輪免許','大型自動二輪免許','小型限定普通二輪免許','原動機付自転車免許','大型特殊免許','小型特殊免許','けん引免許']
export function isDrivingLicense(name){
 const text=name.normalize('NFKC').replace(/\s/g,'')
 return /運転免許|自動車免許|自動車第[一二12]種|原動機付自転車|原付免許|二輪|普通免許|普通一種|普通二種|(?:大型|中型|小型|けん引|牽引)(?:特殊)?免許/.test(text)
}

export const vehicleAngles={Front:'前面',Rear:'後面',Side:'側面'}
export const photoSize={width:960,height:720,maxEncoded:480000}

// Key, label, value type or choices, applicability, optional upper bound.
const equipment=['あり','なし']
export const operationsFields=[
 ['Use','使用区分',['通常','代車']],['From','代車の利用開始日','date'],['Through','代車の利用終了日','date'],
 ['Owner','所有者と本人の続柄',['本人','配偶者','父母','子','兄弟姉妹','その他の親族','勤務先','リース・レンタル','その他']],
 ['InspectionUntil','車検有効期限（対象車のみ）','date','inspection'],
 ['BodyLimit','対人補償額（万円）','limit','motor'],['PropertyLimit','対物補償額（万円）','limit','motor'],
 ['CycleInsurance','自転車保険',['加入済み','未加入','確認中'],'cycle'],['CycleUntil','自転車保険の有効期限','date','cycle'],
 ['Dashcam','ドライブレコーダー',equipment],['Etc','ETC',equipment,'motor'],
 ['Distance','片道距離（km）','decimal','',3000],['Days','月間通勤日数（日）','integer','',31],
 ['Mileage','燃費（km/L）','decimal','motor',1000],['FuelPrice','ガソリン単価（円/L）','decimal','motor',10000],
 ['Toll','片道の有料道路代（円）','integer','motor',1000000],['OtherCost','その他の月額交通費（円）','integer','',10000000]
]
export const forKind=(id,type)=>type==='cycle'?id==='bicycle':type==='inspection'?['car','motorcycle'].includes(id):type!=='motor'||id!=='bicycle'
export const lotFields=[['capacity','収容台数（台）'],['length','全長上限（mm）'],['width','全幅上限（mm）'],['height','全高上限（mm）'],['fee','月額料金（円）'],['share','会社負担額（円）']]
export const lotLabel=(lot,id)=>lot?.state==='あり'?lot.name||(id==='car'?'駐車場':id==='bicycle'?'駐輪場':'二輪置き場'):''
export function commuteCost(v,id,lot){
 const get=k=>Number(String(v[id+k]??'').normalize('NFKC'))
 const days=get('Days'),distance=get('Distance')
 const km=days&&distance?Math.round(days*distance*200)/100:null
 const fuel=id==='bicycle'?0:km!==null&&get('Mileage')&&get('FuelPrice')?Math.round(km*get('FuelPrice')/get('Mileage')):null
 const toll=id==='bicycle'?0:2*days*get('Toll'),other=get('OtherCost')
 const parking=v[id+'Parking']==='必要'&&lot?.state==='あり'&&lot.fee!=null?lot.fee-(lot.share||0):null
 const total=km===null||fuel===null?null:fuel+toll+other+(parking||0)
 return {km,fuel,toll,other,parking,total}
}
