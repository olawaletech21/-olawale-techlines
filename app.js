let token=localStorage.getItem("ot_token")||"", user=null, mode="login", listings=[];const catalogCountries = [
  ["Afghanistan","🇦🇫"],["Albania","🇦🇱"],["Algeria","🇩🇿"],["Andorra","🇦🇩"],
  ["Angola","🇦🇴"],["Argentina","🇦🇷"],["Armenia","🇦🇲"],["Australia","🇦🇺"],
  ["Austria","🇦🇹"],["Azerbaijan","🇦🇿"],["Bahrain","🇧🇭"],["Bangladesh","🇧🇩"],
  ["Belgium","🇧🇪"],["Benin","🇧🇯"],["Botswana","🇧🇼"],["Brazil","🇧🇷"],
  ["Bulgaria","🇧🇬"],["Burkina Faso","🇧🇫"],["Burundi","🇧🇮"],["Cambodia","🇰🇭"],
  ["Cameroon","🇨🇲"],["Canada","🇨🇦"],["Chad","🇹🇩"],["Chile","🇨🇱"],
  ["China","🇨🇳"],["Colombia","🇨🇴"],["Costa Rica","🇨🇷"],["Croatia","🇭🇷"],
  ["Cyprus","🇨🇾"],["Czechia","🇨🇿"],["Denmark","🇩🇰"],["Egypt","🇪🇬"],
  ["Ethiopia","🇪🇹"],["Finland","🇫🇮"],["France","🇫🇷"],["Germany","🇩🇪"],
  ["Ghana","🇬🇭"],["Greece","🇬🇷"],["Hungary","🇭🇺"],["India","🇮🇳"],
  ["Indonesia","🇮🇩"],["Iran","🇮🇷"],["Iraq","🇮🇶"],["Ireland","🇮🇪"],
  ["Israel","🇮🇱"],["Italy","🇮🇹"],["Ivory Coast","🇨🇮"],["Jamaica","🇯🇲"],
  ["Japan","🇯🇵"],["Jordan","🇯🇴"],["Kazakhstan","🇰🇿"],["Kenya","🇰🇪"],
  ["Kuwait","🇰🇼"],["Lebanon","🇱🇧"],["Libya","🇱🇾"],["Malaysia","🇲🇾"],
  ["Mexico","🇲🇽"],["Morocco","🇲🇦"],["Mozambique","🇲🇿"],["Nepal","🇳🇵"],
  ["Netherlands","🇳🇱"],["New Zealand","🇳🇿"],["Niger","🇳🇪"],["Nigeria","🇳🇬"],
  ["Norway","🇳🇴"],["Oman","🇴🇲"],["Pakistan","🇵🇰"],["Peru","🇵🇪"],
  ["Philippines","🇵🇭"],["Poland","🇵🇱"],["Portugal","🇵🇹"],["Qatar","🇶🇦"],
  ["Romania","🇷🇴"],["Russia","🇷🇺"],["Rwanda","🇷🇼"],["Saudi Arabia","🇸🇦"],
  ["Senegal","🇸🇳"],["Serbia","🇷🇸"],["Singapore","🇸🇬"],["South Africa","🇿🇦"],
  ["South Korea","🇰🇷"],["Spain","🇪🇸"],["Sri Lanka","🇱🇰"],["Sudan","🇸🇩"],
  ["Sweden","🇸🇪"],["Switzerland","🇨🇭"],["Taiwan","🇹🇼"],["Tanzania","🇹🇿"],
  ["Thailand","🇹🇭"],["Togo","🇹🇬"],["Tunisia","🇹🇳"],["Turkey","🇹🇷"],
  ["Uganda","🇺🇬"],["Ukraine","🇺🇦"],["United Arab Emirates","🇦🇪"],
  ["United Kingdom","🇬🇧"],["United States","🇺🇸"],["Uruguay","🇺🇾"],
  ["Uzbekistan","🇺🇿"],["Venezuela","🇻🇪"],["Vietnam","🇻🇳"],["Zambia","🇿🇲"],
  ["Zimbabwe","🇿🇼"]
];

const catalogServices = [
  "WhatsApp","Telegram","Facebook","Instagram","TikTok","X (Twitter)",
  "Google","Gmail","Microsoft","Outlook","Yahoo","Apple ID",
  "Amazon","Snapchat","Discord","Signal","Viber","LINE",
  "WeChat","LinkedIn","Pinterest","Reddit","Uber","Bolt",
  "PayPal","Binance","Other services"
];
const $=id=>document.getElementById(id);
const naira=kobo=>"₦"+(Number(kobo)/100).toLocaleString("en-NG",{maximumFractionDigits:0});
function toast(msg){$("toast").textContent=msg;$("toast").style.display="block";setTimeout(()=>$("toast").style.display="none",4000)}
async function api(url,opts={}){const headers={"Content-Type":"application/json",...(opts.headers||{})};if(token)headers.Authorization="Bearer "+token;const r=await fetch(url,{...opts,headers});const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.error||"Something went wrong");return data}
  
async function loadListings(){
  try {
    listings = await api("/api/listings");
  } catch(e) {
    toast(e.message);
  }
  renderListings();
}

function renderListings(){
  const term=$("search").value.toLowerCase();
  const country=$("country").value;
  const service=$("service").value;

  $("country").innerHTML =
    '<option value="">All countries</option>' +
    [...catalogCountries]
      .sort((a,b)=>a[0].localeCompare(b[0]))
      .map(([name,flag]) =>
        `<option value="${esc(name)}">${flag} ${esc(name)}</option>`
      ).join("");

  $("country").value=country;

  $("service").innerHTML =
    '<option value="">All services</option>' +
    catalogServices.map(name =>
      `<option value="${esc(name)}">${esc(name)}</option>`
    ).join("");

  $("service").value=service;

  const rows=listings.filter(x=>
    (x.country+" "+x.service).toLowerCase().includes(term) &&
    (!country||x.country===country) &&
    (!service||x.service===service)
  );

  if(rows.length){
    $("listings").innerHTML=rows.map(x=>`
      <article class="card">
        <div class="cardtop">
          <span class="flag">${esc(x.flag||"🌐")}</span>
          <b>${esc(x.country)}</b>
          <span class="tag">${esc(x.service)}</span>
        </div>
        <div class="price-row">
          <div class="price">
            ${naira(x.price_kobo)}
            <small>per listing · NGN</small>
          </div>
          <button class="order" data-buy="${x.id}">Buy now →</button>
        </div>
        <div class="qty">${x.quantity} available · subject to confirmation</div>
      </article>
    `).join("");
  } else if(country || service || term){
    const selectedCountry=catalogCountries.find(x=>x[0]===country);
    $("listings").innerHTML=`
      <article class="card">
        <div class="cardtop">
          <span class="flag">${selectedCountry?selectedCountry[1]:"🌐"}</span>
          <b>${esc(country||"Selected countries")}</b>
          <span class="tag">${esc(service||"Selected service")}</span>
        </div>
        <h3>Currently unavailable</h3>
        <p>There is no stock for this selection right now. Please check again later.</p>
      </article>
    `;
  } else {
    $("listings").innerHTML=`
      <article class="card">
        <h3>Explore our global catalogue</h3>
        <p>Select a country or service above to check availability.</p>
      </article>
    `;
  }

  $("empty").hidden=true;
}
  
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("search").oninput=renderListings;$("country").onchange=renderListings;$("service").onchange=renderListings;
$("listings").onclick=async e=>{const b=e.target.closest("[data-buy]");if(!b)return;if(!user){toast("Please create an account or log in before ordering.");$("account").scrollIntoView({behavior:"smooth"});return}try{b.disabled=true;b.textContent="Starting…";const result=await api("/api/payments/initialize",{method:"POST",body:JSON.stringify({listingId:Number(b.dataset.buy)})});location.href=result.authorizationUrl}catch(err){toast(err.message);b.disabled=false;b.textContent="Buy now →"}};
document.querySelectorAll("[data-mode]").forEach(b=>{
  b.onclick=()=>{
    mode=b.dataset.mode;

    document.querySelectorAll("[data-mode]").forEach(x=>{
      x.classList.toggle("active",x===b);
    });

    $("nameWrap").hidden=mode!=="register";
    $("verificationWrap").hidden=true;
    $("verificationCode").required=false;
    $("verificationCode").value="";
    $("authForm").reset();
    delete $("authForm").dataset.pendingEmail;

    $("authSubmit").textContent=mode==="register"
      ?"Create account"
      :"Login";
  };
});.forEach(b=>b.onclick=()=>{mode=b.dataset.mode;document.querySelectorAll("[data-mode]").forEach(x=>x.classList.toggle("active",x===b));$("nameWrap").hidden=mode!=="register";$("authForm").elements.password.autocomplete=mode==="login"?"current-password":"new-password"});
$("authForm").onsubmit=async e=>{
  e.preventDefault();

  const f=new FormData(e.target);
  const body=Object.fromEntries(f.entries());

  try {
    if(mode==="register") {
      const email=String(body.email||"").trim().toLowerCase();

      if(!e.target.dataset.pendingEmail) {
        const result=await api("/api/auth/send-code",{
          method:"POST",
          body:JSON.stringify({
            name:body.name,
            email:email,
            password:body.password
          })
        });

        e.target.dataset.pendingEmail=email;
        $("verificationWrap").hidden=false;
        $("verificationCode").required=true;
        toast(result.message);
        return;
      }

      const result=await api("/api/auth/verify-code",{
        method:"POST",
        body:JSON.stringify({
          email:e.target.dataset.pendingEmail,
          code:$("verificationCode").value.trim()
        })
      });

      token=result.token;
      localStorage.setItem("ot_token",token);
      user=result.user;
      delete e.target.dataset.pendingEmail;
      $("verificationWrap").hidden=true;
      $("verificationCode").required=false;
      updateAccount();
      toast("Welcome, "+user.name);
      await loadOrders();
      if(user.role==="admin") await loadAdmin();
      return;
    }

    const result=await api("/api/auth/login",{
      method:"POST",
      body:JSON.stringify(body)
    });

    token=result.token;
    localStorage.setItem("ot_token",token);
    user=result.user;
    updateAccount();
    toast("Welcome, "+user.name);
    await loadOrders();
    if(user.role==="admin") await loadAdmin();

  } catch(err) {
    toast(err.message);
  }
};
$("logout").onclick=()=>{token="";user=null;localStorage.removeItem("ot_token");updateAccount();$("ordersSection").hidden=true;$("adminSection").hidden=true;toast("You have logged out.")};
function updateAccount(){if(user){$("accountTitle").textContent="Welcome, "+user.name;$("accountMessage").textContent=user.email+" · "+user.role;$("authBox").hidden=true;$("logout").hidden=false;$("ordersSection").hidden=false;$("adminTab").hidden=user.role!=="admin"}else{$("accountTitle").textContent="Your account";$("accountMessage").textContent="Create an account or log in to place an order and see your order history.";$("authBox").hidden=false;$("logout").hidden=true;$("adminTab").hidden=true}}
async function loadOrders(){if(!user)return;try{const rows=await api("/api/orders");$("orders").innerHTML=rows.map(o=>`<div class="order-row"><span><b>${esc(o.country)} · ${esc(o.service)}</b><br>Ref: ${esc(o.reference)} · ${naira(o.amount_kobo)}</span><span class="status">${esc(o.status)}</span></div>`).join("")||"No orders yet."}catch(e){toast(e.message)}}
$("refreshOrders").onclick=loadOrders;
$("adminTab").onclick=()=>{$("adminSection").hidden=false;$("adminSection").scrollIntoView({behavior:"smooth"});loadAdmin()};

async function loadAdmin() {
  if (!user || user.role !== "admin") return;

  $("adminSection").hidden = false;

  try {
    const [inventory, orders, reviews] = await Promise.all([
      api("/api/admin/listings"),
      api("/api/orders"),
      api("/api/admin/reviews")
    ]);

    $("totalOrders").textContent = orders.length;

    $("totalStock").textContent = inventory.reduce(
      (sum, item) => sum + Number(item.quantity || 0), 0
    );

    $("activeListings").textContent = inventory.filter(
      item => item.active
    ).length;

    $("pendingOrders").textContent = orders.filter(
      order => !["paid", "paid_stock_review", "fulfilled"].includes(order.status)
    ).length;

    $("adminInventory").innerHTML = inventory.map(x =>
      `<div class="inventory-row">
        <span>${esc(x.flag)} <b>${esc(x.country)}</b> ·
        ${esc(x.service)} · ${naira(x.price_kobo)} ·
        qty ${x.quantity} · ${x.active ? "active" : "hidden"}</span>
        <span>
          <button class="small" data-stock="${x.id}">Set stock</button>
          <button class="small" data-hide="${x.id}">${x.active ? "Hide" : "Show"}</button>
        </span>
      </div>`
    ).join("");

    $("adminOrders").innerHTML = orders.map(o =>
      `<div class="order-row">
        <span><b>${esc(o.customer_name || "Customer")}</b>
        (${esc(o.customer_email || "")})<br>
        ${esc(o.country)} · ${esc(o.service)} ·
        ${esc(o.reference)} · ${naira(o.amount_kobo)}</span>
        <span>${esc(o.status)}
        ${["paid", "paid_stock_review"].includes(o.status)
          ? `<button class="small" data-fulfil="${o.id}">Mark fulfilled</button>`
          : ""}
        </span>
      </div>`
    ).join("") || "No orders yet.";

    $("adminReviews").innerHTML = reviews.map(r =>
      `<div class="review-card">
        <b>${esc(r.customer_name)}</b>
        <p>${"⭐".repeat(r.rating)}</p>
        <p>${esc(r.comment)}</p>
        <p>Status: ${esc(r.status)}</p>
        ${r.status === "pending" ? `
          <button class="small" data-approve-review="${r.id}">Approve</button>
          <button class="small" data-reject-review="${r.id}">Reject</button>
        ` : ""}
      </div>`
    ).join("") || "No customer reviews yet.";

  } catch (e) {
    toast(e.message);
  }
}

$("adminReviews").onclick = async e => {
  const approve = e.target.closest("[data-approve-review]");
  const reject = e.target.closest("[data-reject-review]");

  if (!approve && !reject) return;

  const button = approve || reject;
  const status = approve ? "approved" : "rejected";

  try {
const reviewId = button.dataset.approveReview || button.dataset.rejectReview;

await api("/api/admin/reviews/" + reviewId, {
  method: "PATCH",
  body: JSON.stringify({status})
});
    toast("Review " + status + ".");
    await loadAdmin();
    await loadReviews();
  } catch (err) {
    toast(err.message);
  }
};

// CUSTOMER REVIEWS
async function loadReviews() {
  try {
    const reviews = await api("/api/reviews");
    $("customerReviews").innerHTML = reviews.map(r => `
      <div class="review-card">
        <h3>${esc(r.customer_name)}</h3>
        <p>${"⭐".repeat(r.rating)}</p>
        <p>${esc(r.comment)}</p>
      </div>
    `).join("") || "<p>No reviews yet. Be the first to review us!</p>";
  } catch (err) {
    $("customerReviews").textContent = "Unable to load reviews.";
  }
}

$("reviewForm").onsubmit = async e => {
  e.preventDefault();

  if (!user) {
    toast("Please log in before submitting a review.");
    $("account").scrollIntoView({behavior:"smooth"});
    return;
  }

  const body = Object.fromEntries(new FormData(e.target).entries());
  body.rating = Number(body.rating);

  try {
    await api("/api/reviews", {
      method: "POST",
      body: JSON.stringify(body)
    });

    e.target.reset();
    toast("Review submitted! Waiting for admin approval.");
  } catch (err) {
    toast(err.message);
  }
};

loadReviews();
loadListings();
updateAccount();
