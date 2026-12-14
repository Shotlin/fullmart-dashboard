#!/bin/sh
set -eu
cd "$(dirname "$0")/../../fullmart-app"
out=../fullmart-dashboard/public/customer
"${FLUTTER:-flutter}" build web --no-pub --no-web-resources-cdn --base-href /customer/ --target lib/fullmart/main.dart --output "$out"
cat > "$out/index.html" <<'HTML'
<!doctype html><html><head><base href="/customer/"><meta charset="utf-8"><title>Fullmart preview</title></head><body>
<script>
window.readShop=()=>parent===window?'':parent.shopJSON||''
window.adEvent=(id,action)=>parent.postMessage({id,action},location.origin)
</script>
<script src="flutter_bootstrap.js" async></script></body></html>
HTML
