import {extraChatNames} from './chat-tools.js'
// Each framework lists language IDs used by the job fixtures and the picker.
// The first 11 retain the v39 IDs and their dedicated icons.
export const frameworkFamilies=[
 ['java kotlin', ['spring','Spring Boot'],['fw-spring','Spring Framework'],['fw-spring-mvc','Spring MVC'],['fw-spring-batch','Spring Batch'],['fw-quarkus','Quarkus'],['fw-micronaut','Micronaut'],['fw-struts','Apache Struts'],['fw-hibernate','Hibernate'],['fw-mybatis','MyBatis'],['fw-jsf','Jakarta Faces']],
 ['kotlin',['fw-ktor','Ktor'],['fw-compose','Jetpack Compose']],
 ['javascript typescript',['react','React'],['vuejs','Vue.js'],['nextjs','Next.js'],['fw-nuxt','Nuxt'],['fw-svelte','Svelte'],['fw-sveltekit','SvelteKit'],['fw-astro','Astro'],['fw-remix','Remix'],['fw-express','Express.js'],['fw-fastify','Fastify'],['fw-hono','Hono'],['fw-koa','Koa'],['fw-electron','Electron'],['fw-react-native','React Native'],['fw-ionic','Ionic'],['fw-gatsby','Gatsby'],['fw-solid','SolidJS'],['fw-ember','Ember.js']],
 ['typescript',['angular','Angular'],['fw-nest','NestJS']],
 ['python',['django','Django'],['fastapi','FastAPI'],['flask','Flask'],['fw-tornado','Tornado'],['fw-bottle','Bottle'],['fw-pyramid','Pyramid'],['fw-streamlit','Streamlit'],['fw-drf','Django REST framework'],['fw-pytorch','PyTorch'],['fw-tensorflow','TensorFlow'],['fw-scrapy','Scrapy']],
 ['php',['laravel','Laravel'],['fw-cake','CakePHP'],['fw-symfony','Symfony'],['fw-codeigniter','CodeIgniter'],['fw-fuel','FuelPHP'],['fw-yii','Yii']],
 ['ruby',['rails','Ruby on Rails'],['fw-sinatra','Sinatra'],['fw-hanami','Hanami']],
 ['csharp',['dotnetcore','ASP.NET Core'],['fw-blazor','Blazor'],['fw-ef','Entity Framework Core'],['fw-maui','.NET MAUI'],['fw-asp-mvc','ASP.NET MVC']],
 ['csharp lang-visual-basic-net',['fw-dotnet','.NET Framework'],['fw-wpf','Windows Presentation Foundation'],['fw-winforms','Windows Forms']],
 ['cplusplus',['fw-qt','Qt'],['fw-mfc','Microsoft Foundation Classes'],['fw-wx','wxWidgets'],['fw-boost','Boost']],
 ['go',['fw-gin','Gin'],['fw-echo','Echo'],['fw-fiber','Fiber']],
 ['rust',['fw-axum','Axum'],['fw-actix','Actix Web'],['fw-rocket','Rocket']],
 ['swift',['fw-swiftui','SwiftUI'],['fw-uikit','UIKit'],['fw-vapor','Vapor']],
 ['lang-dart',['fw-flutter','Flutter']],
 ['lang-elixir',['fw-phoenix','Phoenix']],
 ['lang-scala java',['fw-play','Play Framework']]
]
const order=['spring','react','vuejs','django','fastapi','nextjs','laravel','rails','angular','flask','dotnetcore']
export const frameworks=frameworkFamilies.flatMap(([langs,...items])=>items.map(([id,name])=>({
 id,name,kind:'framework',languageIds:langs.split(' '),icon:id.startsWith('fw-')?'framework':id
}))).sort((a,b)=>(order.includes(a.id)?order.indexOf(a.id):100)-(order.includes(b.id)?order.indexOf(b.id):100))
const additions={
 os:'Debian|Fedora|CentOS Stream|AlmaLinux|SUSE Linux Enterprise Server|Oracle Linux|Linux Mint|Arch Linux|FreeBSD|Solaris|HP-UX|IBM i|z/OS|ChromeOS|iPadOS|Windows IoT|QNX|VxWorks|FreeRTOS|Zephyr RTOS',
 engine:'Oracle NoSQL Database|Amazon Aurora|Amazon Redshift|Azure SQL Database|Google Cloud Spanner|BigQuery|Snowflake|Cassandra|CouchDB|Neo4j|Elasticsearch|OpenSearch|ClickHouse|TimescaleDB|DuckDB|Firebird|SAP HANA|Cloud Firestore|H2 Database|InfluxDB',
 db:'DataGrip|TablePlus|HeidiSQL|phpMyAdmin|Adminer|Navicat|Toad for Oracle|MongoDB Compass|RedisInsight|SQL Developer Data Modeler|dbForge Studio|SQLTools|pgcli|Azure Data Studio',
 office:'OneNote|Visio|Microsoft Project|Microsoft Forms|Power Automate|Power Apps|Power BI|Google フォーム|Google カレンダー|Gmail|LibreOffice Calc|LibreOffice Writer|LibreOffice Impress|WPS Office|Adobe Acrobat',
 client:'Remote Desktop Manager|Remmina|TigerVNC|TightVNC|Splashtop|Chrome リモート デスクトップ|Parallels Client|Xshell|SecureCRT|PuTTYgen|Termius|Windows Terminal|iTerm2|Royal TS|eM Client',
 browser:'Brave|Vivaldi|Opera|Chromium|Microsoft Edge DevTools|Safari Web Inspector|Lighthouse|React Developer Tools|Vue Devtools|Redux DevTools|Accessibility Insights|axe DevTools|BrowserStack',
 editor:'Neovim|Emacs|秀丸エディタ|EmEditor|TeraPad|CotEditor|Mery|nano|gedit|Kate|BBEdit|Helix|Zed|Cursor|VSCodium|Brackets',
 ide:'NetBeans|Eclipse Che|Spring Tools|JupyterLab|Jupyter Notebook|RStudio|Qt Creator|Dev-C++|Code::Blocks|Arduino IDE|STM32CubeIDE|MPLAB X IDE|Keil µVision|IAR Embedded Workbench|RAD Studio|Unity Editor|Unreal Editor|Godot Engine',
 source:'GitHub Desktop|GitKraken|TortoiseGit|TortoiseSVN|Mercurial|Perforce Helix Core|Gerrit|Gitea|Forgejo|AWS CodeCommit|Git Extensions|Git LFS|GitHub CLI|Azure DevOps Server',
 script:'GNU Make（自動化）|Access VBA|Word VBA|Office Scripts|Windows Script Host|Power Automate Desktop|UiPath|WinActor|Automation Anywhere|Blue Prism|AutoHotkey|PowerShell ISE|Windows Task Scheduler|T-SQL',
 build:'CMake|Make|MSBuild|Ant|Yarn|pnpm|Rollup|esbuild|Babel|Vitest|Mocha|Cypress|Puppeteer|Appium|Robot Framework|NUnit|xUnit.net|Google Test|Mockito|Storybook|k6|SonarQube',
 api:'curl|HTTPie|REST Client|Thunder Client|Newman|REST Assured|Karate|Swagger UI|ReadyAPI|RapidAPI Client|Apifox|GraphiQL|Apollo Sandbox|grpcurl',
 ci:'Bitbucket Pipelines|AWS CodePipeline|AWS CodeBuild|Google Cloud Build|Argo CD|Flux CD|Tekton|Travis CI|TeamCity|Bamboo|Spinnaker|Drone CI|Buildkite|GitHub Actions Runner|Fastlane',
 diff:'KDiff3|Code Compare|Araxis Merge|P4Merge|WinDiff|diff|GNU grep|GNU diffutils|FileMerge|Compare It!|Delta|Difftastic',
 server:'Caddy|HAProxy|Apache Kafka|RabbitMQ|Apache ActiveMQ|Microsoft Exchange Server|IBM WebSphere|JBoss EAP|GlassFish|OpenLDAP|Samba|Dovecot|Squid|Microsoft Remote Desktop Services|Apache ZooKeeper',
 hosting:'Amazon EC2|AWS Lambda|AWS Amplify|Google Cloud Run|Google App Engine|Azure App Service|Firebase Hosting|Netlify|Cloudflare Pages|Cloudflare Workers|Heroku|Render|DigitalOcean|GitHub Pages|さくらのレンタルサーバ|Xserver|ConoHa VPS|ロリポップ！|Oracle Cloud Infrastructure',
 vm:'VMware Workstation Pro|VMware Fusion|VMware ESXi|Proxmox VE|Xen|Citrix Hypervisor|Parallels Desktop|Virtual Machine Manager|Vagrant|VirtualBox Extension Pack|Azure Virtual Machines|Google Compute Engine|UTM|Multipass',
 containers:'Docker Desktop|Rancher|Minikube|kind|k3s|containerd|CRI-O|Amazon EKS|Google Kubernetes Engine|Azure Kubernetes Service|Harbor|Kustomize|Istio|Lens|Docker Swarm',
 iac:'Pulumi|OpenTofu|Terraform Cloud|Terragrunt|AWS CDK|AWS SAM|Ansible Tower|AWX|Salt|Crossplane|AWS OpsWorks|Azure Resource Manager|Juju|HashiCorp Vault',
 network:'Cisco Packet Tracer|GNS3|EVE-NG|tcpdump|Juniper Junos OS|Cisco Nexus NX-OS|Cisco Catalyst Center|Aruba Central|Palo Alto PAN-OS|Cisco Meraki|FortiManager|NetBox|iPerf3|PuTTY Connection Manager',
 vpn:'OpenVPN GUI|SoftEther VPN Client|SonicWall NetExtender|Pulse Secure Client|Ivanti Secure Access Client|Check Point Endpoint Security VPN|Tailscale|ZeroTier|Zscaler Client Connector|Cloudflare WARP|Azure VPN Client|Tunnelblick',
 transfer:'Transmit|ForkLift|Rclone|SFTP|SCP|lftp|IBM Aspera Connect|AWS CLI|AzCopy|WinRAR|WinZip|Bandizip|PeaZip|Keka|tar|gzip',
 monitor:'New Relic|Dynatrace|Sentry|PagerDuty|Grafana Loki|Fluentd|Logstash|Kibana|Amazon X-Ray|Google Cloud Monitoring|PRTG Network Monitor|Mackerel|Cacti|Icinga|OpenTelemetry',
 operations:'JP1/IM|Systemwalker Operation Manager|千手|Control-M|Apache Airflow|Rundeck|cron|systemd|Datadog Workflow Automation|ManageEngine ServiceDesk Plus|BMC Helix ITSM|Acronis Cyber Protect|NetBackup|HULFT',
 security:'Microsoft Intune|Microsoft Defender for Cloud|Microsoft Purview|Microsoft Entra Connect|Okta|Keycloak|Splunk Enterprise Security|Jamf Pro|Tenable Vulnerability Management|Qualys VMDR|SentinelOne|Sophos Central|Trend Micro Vision One|AWS Security Hub|Google Security Operations',
 chat:Object.keys(extraChatNames).join('|'),
 meeting:'Zoom Webinars|Webex Webinars|Adobe Connect|GoTo Meeting|BlueJeans|V-CUBE ミーティング|LiveOn|BigBlueButton|Discord 音声通話|Slack ハドルミーティング|Around|Whereby Embedded',
 share:'iCloud Drive|Dropbox Business|Google Cloud Storage|Amazon S3|Azure Blob Storage|Synology Drive|ownCloud|Seafile|MEGA|Egnyte|HENNGE Secure Transfer|ShareFile|Fileforce|DocuWorks',
 wiki:'Notion Wiki|MediaWiki|DokuWiki|GitBook|Read the Docs|MkDocs|Sphinx|BookStack|Wiki.js|Scrapbox|Outline|Obsidian|Jupyter Book|Nuclino|Stock',
 task:'Microsoft Planner|Azure Boards|GitHub Projects|GitLab Issues|Linear|ClickUp|Wrike|monday.com|Smartsheet|Basecamp|Todoist|YouTrack|OpenProject|Taiga|Trac|Jooto|WBS Gantt-Chart for Jira',
 ai:'GitHub Copilot Chat|Claude Code|Claude Cowork|Gemini Code Assist|Amazon Bedrock|Azure OpenAI Service|OpenAI Codex|Cursor Agent|Windsurf|Tabnine|JetBrains AI Assistant|Ollama|LM Studio|Dify|LangChain|LlamaIndex|Perplexity|NotebookLM|Stable Diffusion|Adobe Firefly',
 design:'Adobe XD|Adobe InDesign|Adobe After Effects|Adobe Premiere Pro|Adobe Lightroom|Adobe Fresco|Adobe Express|FigJam|Framer|InVision|Affinity Designer|Affinity Photo|GIMP|Inkscape|Krita|CLIP STUDIO PAINT|Blender|Maya|3ds Max|Cinema 4D|SketchUp|DaVinci Resolve|CorelDRAW|Procreate|Penpot|Miro'
}
export const toolAdditions=Object.fromEntries(Object.entries(additions).map(([key,items])=>[key,items.split('|')]))
