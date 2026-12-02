#!/usr/bin/env bash
# DocVault backend checks — run from C:\docvault\backend in a SECOND Git Bash window
#   bash check.sh
# The server must be running (npm run dev) in the first window: OTP codes are printed there.

API="${API:-http://localhost:5000/api}"
EMAIL="${EMAIL:-test$(date +%s)@docvault.in}"   # a fresh email every run
PASS="secret123"

# Read one field from JSON using Node (Git Bash has no jq). Usage: echo "$json" | field data.token
field() { node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{const v='$1'.split('.').reduce((o,k)=>o==null?o:o[k],JSON.parse(s));console.log(v===undefined||v===null?'':typeof v==='object'?JSON.stringify(v):v)}catch{console.log('')}})"; }

pass=0; fail=0
check() { # check "description" "actual" "expected"
  if [ "$2" == "$3" ]; then echo "✅ $1"; pass=$((pass+1)); else echo "❌ $1  (got: '$2', expected: '$3')"; fail=$((fail+1)); fi
}
post() { curl -s -X POST "$API$1" -H "Content-Type: application/json" ${TOKEN:+-H "Authorization: Bearer $TOKEN"} -d "$2"; }
get()  { curl -s "$API$1" ${TOKEN:+-H "Authorization: Bearer $TOKEN"}; }

echo "── 1. Health ──"
R=$(get /health)
check "server is up" "$(echo "$R" | field status)" "ok"
check "database connected" "$(echo "$R" | field database)" "connected"

echo; echo "── 2. Sign up ($EMAIL) ──"
R=$(post /auth/signup '{"name":"Fazal","email":"'"$EMAIL"'","mobile":"9876543210","password":"abc"}')
check "weak password rejected" "$(echo "$R" | field success)" "false"
R=$(post /auth/signup '{"name":"Fazal Mahfooz","email":"'"$EMAIL"'","mobile":"9876543210","password":"'"$PASS"'","language":"en"}')
check "sign-up accepted" "$(echo "$R" | field success)" "true"
R=$(post /auth/login '{"email":"'"$EMAIL"'","password":"'"$PASS"'"}')
check "login blocked until verified" "$(echo "$R" | field code)" "EMAIL_NOT_VERIFIED"

echo; echo "── 3. Verify email ──"
R=$(post /auth/verify-email '{"email":"'"$EMAIL"'","code":"000000"}')
check "wrong code rejected" "$(echo "$R" | field success)" "false"
echo "👉 Look at the server window for the latest code sent to $EMAIL"
read -r -p "   Enter the 6-digit code: " CODE
R=$(post /auth/verify-email '{"email":"'"$EMAIL"'","code":"'"$CODE"'"}')
TOKEN=$(echo "$R" | field data.token)
check "email verified, token received" "$( [ -n "$TOKEN" ] && echo yes || echo no)" "yes"
check "you are family admin" "$(echo "$R" | field data.user.familyRole)" "admin"
echo "   family: $(echo "$R" | field data.user.family.name)"
[ -z "$TOKEN" ] && { echo "Stopping: no token. Response was: $R"; exit 1; }

echo; echo "── 4. Protected routes ──"
check "GET /me with token" "$(get /me | field data.email)" "$EMAIL"
check "GET /me without token is refused" "$(curl -s "$API/me" | field message)" "Please log in"
R=$(post /auth/login '{"email":"'"$EMAIL"'","password":"wrongpass1"}')
check "wrong password rejected" "$(echo "$R" | field message)" "Wrong email or password"

echo; echo "── 5. Family members ──"
R=$(post /members '{"name":"Abbu","relation":"father","bloodGroup":"B+"}');  FATHER=$(echo "$R" | field data._id)
check "father added" "$(echo "$R" | field data.relation)" "father"
R=$(post /members '{"name":"Sana","relation":"spouse"}');  SPOUSE=$(echo "$R" | field data._id)
R=$(post /members '{"name":"Ayaan","relation":"son","dateOfBirth":"15-08-2015"}')
check "son added (DD-MM-YYYY date)" "$(echo "$R" | field data.relation)" "son"
R=$(get /family/tree)
check "tree has 3 generations" "$(echo "$R" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).data.levels.map(l=>l.generation).join(',')))")" "-1,0,1"
echo "   tree: $(echo "$R" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).data.levels.map(l=>l.label+': '+l.members.map(m=>m.name).join(', ')).join('  |  ')))")"

echo; echo "── 6. Documents ──"
SOON=$(node -e "const d=new Date(Date.now()+20*864e5);console.log(d.toISOString().slice(0,10))")
PAST=$(node -e "const d=new Date(Date.now()-3*864e5);console.log(d.toISOString().slice(0,10))")
R=$(post /documents '{"member":"'"$FATHER"'","type":"passport","number":"Z1234567","issueDate":"2017-01-10","expiryDate":"'"$SOON"'"}')
DOC=$(echo "$R" | field data._id)
check "passport number masked" "$(echo "$R" | field data.numberMasked)" "XXXX XXXX 4567"
check "passport status expiring" "$(echo "$R" | field data.status)" "expiring"
R=$(post /documents '{"member":"'"$FATHER"'","type":"aadhaar","number":"1234 5678 9012"}')
check "aadhaar keeps last 4 only" "$(echo "$R" | field data.numberLast4)" "9012"
R=$(post /documents '{"member":"'"$SPOUSE"'","type":"puc","expiryDate":"'"$PAST"'"}')
check "expired PUC detected" "$(echo "$R" | field data.status)" "expired"
check "full number decrypts on reveal" "$(post /documents/$DOC/reveal '{}' | field data.number)" "Z1234567"
R=$(get /documents/dashboard)
check "dashboard counts 1 expired" "$(echo "$R" | field data.counts.expired)" "1"
R=$(get /documents/$DOC)
check "renewal checklist in Hindi too" "$(echo "$R" | field data.typeInfo.name.hi)" "पासपोर्ट"

echo; echo "── 7. Upload + download a file ──"
printf '%%PDF-1.4 DocVault test file %s\n' "$(date)" > dv_test.pdf
R=$(curl -s -X POST "$API/documents/$DOC/files" -H "Authorization: Bearer $TOKEN" -F "files=@dv_test.pdf;type=application/pdf")
FILE=$(echo "$R" | field data.0._id)
check "file uploaded" "$(echo "$R" | field success)" "true"
curl -s "$API/documents/$DOC/files/$FILE" -H "Authorization: Bearer $TOKEN" -o dv_download.pdf
check "downloaded file matches the original" "$(cmp -s dv_test.pdf dv_download.pdf && echo same || echo different)" "same"
printf 'MZ' > dv_bad.exe
R=$(curl -s -X POST "$API/documents/$DOC/files" -H "Authorization: Bearer $TOKEN" -F "files=@dv_bad.exe;type=application/x-msdownload")
check ".exe upload rejected" "$(echo "$R" | field success)" "false"
rm -f dv_test.pdf dv_download.pdf dv_bad.exe

echo; echo "── 8. Activity log ──"
check "download was logged" "$(get /activity | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).data.some(a=>a.action==='document.download')))")" "true"
echo "   latest: $(get /activity | field data.0.summary)"

echo; echo "── 9. Admin ──"
check "normal user blocked from admin" "$(get /admin/stats | field message)" "You do not have access to this"
if [ -n "$ADMIN_PASSWORD" ]; then
  ADMIN_TOKEN=$(post /auth/login '{"email":"'"${ADMIN_EMAIL:-admin@docvault.app}"'","password":"'"$ADMIN_PASSWORD"'"}' | field data.token)
  R=$(TOKEN=$ADMIN_TOKEN get /admin/stats)
  check "admin sees stats" "$(echo "$R" | field success)" "true"
  echo "   users: $(echo "$R" | field data.users)"
  R=$(TOKEN=$ADMIN_TOKEN post /admin/reminders/run '{}')
  echo "   reminders run: $(echo "$R" | field data)"
else
  echo "   (skipped — run with ADMIN_PASSWORD=yourpassword bash check.sh to test admin)"
fi

echo; echo "════════════════════════════════"
echo "  $pass passed, $fail failed"
echo "════════════════════════════════"