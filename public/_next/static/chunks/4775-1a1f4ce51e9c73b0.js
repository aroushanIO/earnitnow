try{let e="undefined"!=typeof window?window:"undefined"!=typeof global?global:"undefined"!=typeof globalThis?globalThis:"undefined"!=typeof self?self:{},t=(new e.Error).stack;t&&(e._sentryDebugIds=e._sentryDebugIds||{},e._sentryDebugIds[t]="b39a58b6-8803-4307-ae4f-59682280ac81",e._sentryDebugIdIdentifier="sentry-dbid-b39a58b6-8803-4307-ae4f-59682280ac81")}catch(e){}"use strict";(self.webpackChunk_N_E=self.webpackChunk_N_E||[]).push([[4775],{52249:function(e,t,r){r.d(t,{KO:function(){return m},zt:function(){return s}});var n=r(75271),o=r(97786),i=r(19696);let a=(0,n.createContext)(void 0);function l(e){let t=(0,n.useContext)(a);return(null==e?void 0:e.store)||t||(0,o.K7)()}function s({children:e,store:t}){let r=(0,n.useRef)(null);return t?(0,n.createElement)(a.Provider,{value:t},e):(null===r.current&&(r.current=(0,o.MT)()),(0,n.createElement)(a.Provider,{value:r.current},e))}let u=e=>"function"==typeof(null==e?void 0:e.then),d=e=>{e.status||(e.status="pending",e.then(t=>{e.status="fulfilled",e.value=t},t=>{e.status="rejected",e.reason=t}))},c=n.use||(e=>{if("pending"===e.status)throw e;if("fulfilled"===e.status)return e.value;if("rejected"===e.status)throw e.reason;throw d(e),e}),f=new WeakMap,p=(e,t,r)=>{let n=(0,i.EX)(e),o=n[26],a=f.get(t);return a||(a=new Promise((i,l)=>{let s=t,d=e=>t=>{s===e&&i(t)},c=e=>t=>{s===e&&l(t)},p=()=>{try{let t=r();u(t)?(f.set(t,a),s=t,t.then(d(t),c(t)),o(n,e,t,p)):i(t)}catch(e){l(e)}};t.then(d(t),c(t)),o(n,e,t,p)}),f.set(t,a)),a};function m(e,t){return[function(e,t){let{delay:r,unstable_promiseStatus:o=!n.use}=t||{},i=l(t),[[a,s,f],m]=(0,n.useReducer)(t=>{let r=i.get(e);return Object.is(t[0],r)&&t[1]===i&&t[2]===e?t:[r,i,e]},void 0,()=>[i.get(e),i,e]),g=a;if((s!==i||f!==e)&&(m(),g=i.get(e)),(0,n.useEffect)(()=>{let t=i.sub(e,()=>{if(o)try{let t=i.get(e);u(t)&&d(p(i,t,()=>i.get(e)))}catch(e){}if("number"==typeof r){console.warn(`[DEPRECATED] delay option is deprecated and will be removed in v3.

Migration guide:

Create a custom hook like the following.

function useAtomValueWithDelay<Value>(
  atom: Atom<Value>,
  options: { delay: number },
): Value {
  const { delay } = options
  const store = useStore(options)
  const [value, setValue] = useState(() => store.get(atom))
  useEffect(() => {
    const unsub = store.sub(atom, () => {
      setTimeout(() => setValue(store.get(atom)), delay)
    })
    return unsub
  }, [store, atom, delay])
  return value
}
`),setTimeout(m,r);return}m()});return m(),t},[i,e,r,o]),(0,n.useDebugValue)(g),u(g)){let t=p(i,g,()=>i.get(e));return o&&d(t),c(t)}return g}(e,t),function(e,t){let r=l(t);return(0,n.useCallback)((...t)=>{if(!("write"in e))throw Error("not writable atom");return r.set(e,...t)},[r,e])}(e,t)]}},97786:function(e,t,r){let n,o;r.d(t,{K7:function(){return c},MT:function(){return d},cn:function(){return l}});var i=r(19696);let a=0;function l(e,t){let r=`atom${++a}`,n={toString(){return this.debugLabel?r+":"+this.debugLabel:r}};return"function"==typeof e?n.read=e:(n.init=e,n.read=s,n.write=u),t&&(n.write=t),n}function s(e){return e(this)}function u(e,t,r){return t(this,"function"==typeof r?r(e(this)):r)}function d(){return n?n():(0,i.KE)()}function c(){return o||(o=d(),globalThis.__JOTAI_DEFAULT_STORE__||(globalThis.__JOTAI_DEFAULT_STORE__=o),globalThis.__JOTAI_DEFAULT_STORE__!==o&&console.warn("Detected multiple Jotai instances. It may cause unexpected behavior with the default store. https://github.com/pmndrs/jotai/discussions/2044")),o}},19696:function(e,t,r){function n(e){return"function"==typeof e.write}function o(e){return"v"in e||"e"in e}function i(e){if("e"in e)throw e.e;if(!("v"in e))throw Error("[Bug] atom state is not initialized");return e.v}function a(e){return"function"==typeof(null==e?void 0:e.then)}function l(e,t,r){if(!r.p.has(e)){r.p.add(e);let n=()=>r.p.delete(e);t.then(n,n)}}function s(e,t,r){let n=r.get(e),o=null==n?void 0:n.t,i=t.p;if(!(null==o?void 0:o.size))return i;if(!i.size)return o;let a=new Set(o);for(let e of i)a.add(e);return a}r.d(t,{EX:function(){return O},KE:function(){return A}});let u=(e,t,r,...n)=>r.read(...n),d=(e,t,r,...n)=>r.write(...n),c=(e,t,r)=>r.INTERNAL_onInit(t),f=(e,t,r,n)=>{var o;return null==(o=r.onMount)?void 0:o.call(r,n)},p=(e,t,r)=>{var n;let o=e[0],i=o.get(r);if(!i){let a=e[6],l=e[9];i={d:new Map,p:new Set,n:0},o.set(r,i),null==(n=a.i)||n.call(a,r),r.INTERNAL_onInit&&l(e,t,r)}return i},m=(e,t)=>{var r;let n=e[1],o=e[3],i=e[4],a=e[5],l=e[6],s=e[13];if(!l.f&&!o.size&&!i.size&&!a.size)return;let u=[],d=e=>{try{e()}catch(e){u.push(e)}};do{l.f&&d(l.f);let u=new Set;for(let e of o){let t=null==(r=n.get(e))?void 0:r.l;if(t)for(let e of t)u.add(e)}for(let e of(o.clear(),a))u.add(e);for(let e of(a.clear(),i))u.add(e);for(let e of(i.clear(),u))d(e);o.size&&s(e,t)}while(o.size||a.size||i.size);if(u.length)throw AggregateError(u)},g=(e,t)=>{let r=e[1],n=e[2],o=e[3],i=e[11],a=e[14],l=e[17];if(!o.size)return;let u=[],d=[],c=new WeakSet,f=new WeakSet,p=[],m=[];for(let r of o)p.push(r),m.push(i(e,t,r));for(;p.length;){let o=p.length-1,a=p[o],l=m[o];if(f.has(a)){p.pop(),m.pop();continue}if(c.has(a)){if(n.get(a)===l.n)u.push(a),d.push(l);else if(n.has(a))throw Error("[Bug] invalidated atom exists");f.add(a),p.pop(),m.pop();continue}for(let n of(c.add(a),s(a,l,r)))c.has(n)||(p.push(n),m.push(i(e,t,n)))}for(let r=u.length-1;r>=0;--r){let i=u[r],s=d[r],c=!1;for(let e of s.d.keys())if(e!==i&&o.has(e)){c=!0;break}c&&(n.set(i,s.n),a(e,t,i),l(e,t,i)),n.delete(i)}},h=new WeakSet,y=(e,t,r)=>{var s,u;let d,c;let f=e[1],p=e[2],m=e[3],g=e[6],y=e[7],v=e[11],b=e[12],w=e[13],E=e[14],x=e[16],k=e[17],S=e[20],I=e[26],_=e[28],D=v(e,t,r),T=_[0];if(o(D)){if(f.has(r)&&p.get(r)!==D.n||D.m===T)return D.m=T,D;let n=!1;for(let[r,o]of D.d)if(E(e,t,r).n!==o){n=!0;break}if(!n)return D.m=T,D}let z=!0,O=new Set(D.d.keys()),A=()=>{for(let e of O)D.d.delete(e)},C=()=>{if(f.has(r)){let n=!m.size;k(e,t,r),n&&(w(e,t),b(e,t))}},N=D.n,L=p.get(r)===N;try{h.delete(t);let u=y(e,t,r,n=>{var s;if(n===r){let r=v(e,t,n);if(!o(r)){if("init"in n)S(e,t,n,n.init);else throw Error("no atom init")}return i(r)}let u=E(e,t,n);try{return i(u)}finally{O.delete(n),D.d.set(n,u.n),a(D.v)&&l(r,D.v,u),f.has(r)&&(null==(s=f.get(n))||s.t.add(r)),z||C()}},{get signal(){return d||(d=new AbortController),d.signal},get setSelf(){return console.warn("[DEPRECATED] setSelf is deprecated and will be removed in v3."),n(r)||console.warn("setSelf function cannot be used with read-only atom"),!c&&n(r)&&(c=(...n)=>{if(z&&console.warn("setSelf function cannot be called in sync"),!z)try{return x(e,t,r,n)}finally{w(e,t),b(e,t)}}),c}});if(h.has(t)&&console.warn("Detected store mutation during atom read. This is not supported."),S(e,t,r,u),a(u)){I(e,t,u,()=>null==d?void 0:d.abort());let r=()=>{A(),C()};u.then(r,r)}else A();return null==(s=g.r)||s.call(g,r),D.m=T,D}catch(e){if(function(e){if(!(e instanceof Error))return!1;let t=e.name,r=e.message.toLowerCase();return("RangeError"===t||"InternalError"===t)&&(r.includes("call stack")||r.includes("too much recursion")||r.includes("stack overflow"))}(e))throw e;return delete D.v,D.e=e,++D.n,D.m=T,D}finally{z=!1,D.n!==N&&L&&(p.set(r,D.n),m.add(r),null==(u=g.c)||u.call(g,r))}},v=(e,t,r)=>{let n=e[1],o=e[2],i=e[11],a=[r];for(;a.length;){let r=a.pop(),l=i(e,t,r);for(let u of s(r,l,n)){let r=i(e,t,u);o.get(u)!==r.n&&(o.set(u,r.n),a.push(u))}}},b=(e,t,r,n)=>{let o=e[3],a=e[6],l=e[8],s=e[11],u=e[12],d=e[13],c=e[14],f=e[15],p=e[16],m=e[17],g=e[20],y=e[28],v=!0;try{return l(e,t,r,r=>i(c(e,t,r)),(n,...i)=>{var l;let c=s(e,t,n);try{if(n!==r)return p(e,t,n,i);{if(!("init"in n))throw Error("atom not writable");h.add(t);let r=c.n,s=i[0];g(e,t,n,s),m(e,t,n),r!==c.n&&(++y[0],o.add(n),f(e,t,n),null==(l=a.c)||l.call(a,n));return}}finally{v||(d(e,t),u(e,t))}},...n)}finally{v=!1}},w=(e,t,r)=>{var n;let o=e[1],i=e[3],a=e[6],l=e[11],s=e[15],u=e[18],d=e[19],c=l(e,t,r),f=o.get(r);if(f&&c.d.size>0){for(let[o,d]of c.d)if(!f.d.has(o)){let c=l(e,t,o);u(e,t,o).t.add(r),f.d.add(o),d!==c.n&&(i.add(o),s(e,t,o),null==(n=a.c)||n.call(a,o))}for(let n of f.d)if(!c.d.has(n)){f.d.delete(n);let o=d(e,t,n);null==o||o.t.delete(r)}}},E=(e,t,r)=>{var o;let i=e[1],a=e[4],l=e[6],s=e[10],u=e[11],d=e[12],c=e[13],f=e[14],p=e[16],m=e[18],g=u(e,t,r),h=i.get(r);if(!h){for(let n of(f(e,t,r),g.d.keys()))m(e,t,n).t.add(r);h={l:new Set,d:new Set(g.d.keys()),t:new Set},i.set(r,h),n(r)&&r.onMount&&a.add(()=>{let n=!0;try{let o=s(e,t,r,(...o)=>{try{return p(e,t,r,o)}finally{n||(c(e,t),d(e,t))}});o&&(h.u=()=>{n=!0;try{o()}finally{n=!1}})}finally{n=!1}}),null==(o=l.m)||o.call(l,r)}return h},x=(e,t,r)=>{var n,o;let i=e[1],a=e[5],l=e[6],s=e[11],u=e[19],d=s(e,t,r),c=i.get(r);if(!c||c.l.size)return c;let f=!1;for(let e of c.t)if(null==(n=i.get(e))?void 0:n.d.has(r)){f=!0;break}if(!f){for(let n of(c.u&&a.add(c.u),c=void 0,i.delete(r),d.d.keys())){let o=u(e,t,n);null==o||o.t.delete(r)}null==(o=l.u)||o.call(l,r);return}return c},k=(e,t,r,n)=>{let o=e[11],i=e[27],s=o(e,t,r),u="v"in s,d=s.v;if(a(n))for(let i of s.d.keys())l(r,n,o(e,t,i));s.v=n,delete s.e,u&&Object.is(d,s.v)||(++s.n,a(d)&&i(e,t,d))},S=(e,t,r)=>i((0,e[14])(e,t,r)),I=(e,t,r,...n)=>{let o=e[3],i=e[12],a=e[13],l=e[16],s=o.size;try{return l(e,t,r,n)}finally{o.size!==s&&(a(e,t),i(e,t))}},_=(e,t,r,n)=>{let o=e[12],i=e[18],a=e[19],l=i(e,t,r).l;return l.add(n),o(e,t),()=>{l.delete(n),a(e,t,r),o(e,t)}},D=(e,t,r,n)=>{let o=e[25],i=o.get(r);if(!i){i=new Set,o.set(r,i);let e=()=>o.delete(r);r.then(e,e)}i.add(n)},T=(e,t,r)=>{let n=e[25].get(r);null==n||n.forEach(e=>e())},z=new WeakMap;function O(e){let t=z.get(e);if(!t)throw Error("Store must be created by buildStore to read its building blocks");let r=t[24];return r?r(t,e):t}function A(...e){let t={get:e=>n(r,t,e),set:(e,...n)=>o(r,t,e,...n),sub:(e,n)=>i(r,t,e,n)},r=[new WeakMap,new WeakMap,new WeakMap,new Set,new Set,new Set,{},u,d,c,f,p,m,g,y,v,b,w,E,x,k,S,I,_,void 0,new WeakMap,D,T,[0]].map((t,r)=>e[r]||t);z.set(t,Object.freeze(r));let n=r[21],o=r[22],i=r[23];return t}},26257:function(e,t,r){r.d(t,{O4:function(){return l}});var n=r(97786);let o=Symbol("RESET"),i=e=>"function"==typeof(null==e?void 0:e.then),a=function(e=()=>{try{return window.localStorage}catch(e){"undefined"!=typeof window&&console.warn(e);return}},t){var r;let n,o,a;let l={getItem:(t,r)=>{var a,l;let s=e=>{if(n!==(e=e||"")){try{o=JSON.parse(e,void 0)}catch(e){return r}n=e}return o},u=null!=(l=null==(a=e())?void 0:a.getItem(t))?l:null;return i(u)?u.then(s):s(u)},setItem:(t,r)=>{var n;return null==(n=e())?void 0:n.setItem(t,JSON.stringify(r,void 0))},removeItem:t=>{var r;return null==(r=e())?void 0:r.removeItem(t)}};try{a=null==(r=e())?void 0:r.subscribe}catch(e){}if(!a&&"undefined"!=typeof window&&"function"==typeof window.addEventListener&&window.Storage&&(a=(t,r)=>{if(!(e() instanceof window.Storage))return()=>{};let n=n=>{n.storageArea===e()&&n.key===t&&r(n.newValue)};return window.addEventListener("storage",n),()=>{window.removeEventListener("storage",n)}}),a){let e;l.subscribe=(e=a,(t,r,n)=>e(t,e=>{let t;try{t=JSON.parse(e||"",void 0)}catch(e){t=n}r(t)}))}return l}();function l(e,t,r=a,l){let s=null==l?void 0:l.getOnInit,u=(0,n.cn)(s?r.getItem(e,t):t);return u.debugPrivate=!0,u.onMount=n=>{var o;return n(r.getItem(e,t)),null==(o=r.subscribe)?void 0:o.call(r,e,n,t)},(0,n.cn)(e=>e(u),(n,a,l)=>{let s="function"==typeof l?l(n(u)):l;return s===o?(a(u,t),r.removeItem(e)):i(s)?s.then(t=>(a(u,t),r.setItem(e,t))):(a(u,s),r.setItem(e,s))})}},1168:function(e,t,r){r.d(t,{L:function(){return o}});var n=Symbol.for("constructDateFrom");function o(e,t){return"function"==typeof e?e(t):e&&"object"==typeof e&&n in e?e[n](t):e instanceof Date?new e.constructor(t):new Date(t)}},86555:function(e,t,r){r.d(t,{y:function(){return o}});var n=r(1168);function o(e){return(0,n.L)(e,Date.now())}},18304:function(e,t,r){r.d(t,{K:function(){return l}});var n=r(80040),o=r(1168),i=r(29745);function a(e,t){var r=(0,i.Q)(e,null==t?void 0:t.in);return r.setHours(0,0,0,0),r}function l(e,t,r){var i=function(e){for(var t=arguments.length,r=Array(t>1?t-1:0),n=1;n<t;n++)r[n-1]=arguments[n];var i=o.L.bind(null,e||r.find(function(e){return"object"==typeof e}));return r.map(i)}(null==r?void 0:r.in,e,t),l=(0,n.Z)(i,2),s=l[0],u=l[1];return+a(s)==+a(u)}},20295:function(e,t,r){r.d(t,{z:function(){return a}});var n=r(1168),o=r(86555),i=r(18304);function a(e,t){return(0,i.K)((0,n.L)((null==t?void 0:t.in)||e,e),(0,o.y)((null==t?void 0:t.in)||e))}},74785:function(e,t,r){r.d(t,{g:function(){return l}});var n=r(1168),o=r(86555),i=r(18304),a=r(29745);function l(e,t){var r,l,s;return(0,i.K)((0,n.L)((null==t?void 0:t.in)||e,e),(r=(0,o.y)((null==t?void 0:t.in)||e),l=void 0,s=(0,a.Q)(r,null==l?void 0:l.in),isNaN(-1)?(0,n.L)((null==l?void 0:l.in)||r,NaN):(s.setDate(s.getDate()+-1),s)))}},29745:function(e,t,r){r.d(t,{Q:function(){return o}});var n=r(1168);function o(e,t){return(0,n.L)(t||e,e)}},89137:function(e,t,r){let n,o;r.d(t,{x7:function(){return ef},Am:function(){return W}});var i,a=r(75271);let l={data:""},s=e=>{if("object"==typeof window){let t=(e?e.querySelector("#_goober"):window._goober)||Object.assign(document.createElement("style"),{innerHTML:" ",id:"_goober"});return t.nonce=window.__nonce__,t.parentNode||(e||document.head).appendChild(t),t.firstChild}return e||l},u=/(?:([\u0080-\uFFFF\w-%@]+) *:? *([^{;]+?);|([^;}{]*?) *{)|(}\s*)/g,d=/\/\*[^]*?\*\/|  +/g,c=/\n+/g,f=(e,t)=>{let r="",n="",o="";for(let i in e){let a=e[i];"@"==i[0]?"i"==i[1]?r=i+" "+a+";":n+="f"==i[1]?f(a,i):i+"{"+f(a,"k"==i[1]?"":t)+"}":"object"==typeof a?n+=f(a,t?t.replace(/([^,])+/g,e=>i.replace(/([^,]*:\S+\([^)]*\))|([^,])+/g,t=>/&/.test(t)?t.replace(/&/g,e):e?e+" "+t:t)):i):null!=a&&(i="-"==i[1]?i:i.replace(/[A-Z]/g,"-$&").toLowerCase(),o+=f.p?f.p(i,a):i+":"+a+";")}return r+(t&&o?t+"{"+o+"}":o)+n},p={},m=e=>{if("object"==typeof e){let t="";for(let r in e)t+=r+m(e[r]);return t}return e},g=(e,t,r,n,o)=>{var i;let a=m(e),l=p[a]||(p[a]=(e=>{let t=0,r=11;for(;t<e.length;)r=101*r+e.charCodeAt(t++)>>>0;return"go"+r})(a));if(!p[l]){let t=a!==e?e:(e=>{let t,r,n=[{}];for(;t=u.exec(e.replace(d,""));)t[4]?n.shift():t[3]?(r=t[3].replace(c," ").trim(),n.unshift(n[0][r]=n[0][r]||{})):n[0][t[1]]=t[2].replace(c," ").trim();return n[0]})(e);p[l]=f(o?{["@keyframes "+l]:t}:t,r?"":"."+l)}let s=r&&p.g;return r&&(p.g=p[l]),i=p[l],s?t.data=t.data.replace(s,i):-1===t.data.indexOf(i)&&(t.data=n?i+t.data:t.data+i),l},h=(e,t,r)=>e.reduce((e,n,o)=>{let i=t[o];if(i&&i.call){let e=i(r),t=e&&e.props&&e.props.className||/^go/.test(e)&&e;i=t?"."+t:e&&"object"==typeof e?e.props?"":f(e,""):!1===e?"":e}return e+n+(null==i?"":i)},"");function y(e){let t=this||{},r=e.call?e(t.p):e;return g(r.unshift?r.raw?h(r,[].slice.call(arguments,1),t.p):r.reduce((e,r)=>Object.assign(e,r&&r.call?r(t.p):r),{}):r,s(t.target),t.g,t.o,t.k)}y.bind({g:1});let v,b,w,E=y.bind({k:1});function x(e,t){let r=this||{};return function(){let n=arguments;function o(i,a){let l=Object.assign({},i),s=l.className||o.className;r.p=Object.assign({theme:b&&b()},l),r.o=/go\d/.test(s),l.className=y.apply(r,n)+(s?" "+s:""),t&&(l.ref=a);let u=e;return e[0]&&(u=l.as||e,delete l.as),w&&u[0]&&w(l),v(u,l)}return t?t(o):o}}var k=e=>"function"==typeof e,S=(e,t)=>k(e)?e(t):e,I=(n=0,()=>(++n).toString()),_=()=>{if(void 0===o&&"u">typeof window){let e=matchMedia("(prefers-reduced-motion: reduce)");o=!e||e.matches}return o},D="default",T=(e,t)=>{let{toastLimit:r}=e.settings;switch(t.type){case 0:return{...e,toasts:[t.toast,...e.toasts].slice(0,r)};case 1:return{...e,toasts:e.toasts.map(e=>e.id===t.toast.id?{...e,...t.toast}:e)};case 2:let{toast:n}=t;return T(e,{type:e.toasts.find(e=>e.id===n.id)?1:0,toast:n});case 3:let{toastId:o}=t;return{...e,toasts:e.toasts.map(e=>e.id===o||void 0===o?{...e,dismissed:!0,visible:!1}:e)};case 4:return void 0===t.toastId?{...e,toasts:[]}:{...e,toasts:e.toasts.filter(e=>e.id!==t.toastId)};case 5:return{...e,pausedAt:t.time};case 6:let i=t.time-(e.pausedAt||0);return{...e,pausedAt:void 0,toasts:e.toasts.map(e=>({...e,pauseDuration:e.pauseDuration+i}))}}},z=[],O={toasts:[],pausedAt:void 0,settings:{toastLimit:20}},A={},C=(e,t=D)=>{A[t]=T(A[t]||O,e),z.forEach(([e,r])=>{e===t&&r(A[t])})},N=e=>Object.keys(A).forEach(t=>C(e,t)),L=e=>Object.keys(A).find(t=>A[t].toasts.some(t=>t.id===e)),j=(e=D)=>t=>{C(t,e)},$={blank:4e3,error:4e3,success:2e3,loading:1/0,custom:4e3},M=(e={},t=D)=>{let[r,n]=(0,a.useState)(A[t]||O),o=(0,a.useRef)(A[t]);(0,a.useEffect)(()=>(o.current!==A[t]&&n(A[t]),z.push([t,n]),()=>{let e=z.findIndex(([e])=>e===t);e>-1&&z.splice(e,1)}),[t]);let i=r.toasts.map(t=>{var r,n,o;return{...e,...e[t.type],...t,removeDelay:t.removeDelay||(null==(r=e[t.type])?void 0:r.removeDelay)||(null==e?void 0:e.removeDelay),duration:t.duration||(null==(n=e[t.type])?void 0:n.duration)||(null==e?void 0:e.duration)||$[t.type],style:{...e.style,...null==(o=e[t.type])?void 0:o.style,...t.style}}});return{...r,toasts:i}},P=(e,t="blank",r)=>({createdAt:Date.now(),visible:!0,dismissed:!1,type:t,ariaProps:{role:"status","aria-live":"polite"},message:e,pauseDuration:0,...r,id:(null==r?void 0:r.id)||I()}),R=e=>(t,r)=>{let n=P(t,e,r);return j(n.toasterId||L(n.id))({type:2,toast:n}),n.id},W=(e,t)=>R("blank")(e,t);W.error=R("error"),W.success=R("success"),W.loading=R("loading"),W.custom=R("custom"),W.dismiss=(e,t)=>{let r={type:3,toastId:e};t?j(t)(r):N(r)},W.dismissAll=e=>W.dismiss(void 0,e),W.remove=(e,t)=>{let r={type:4,toastId:e};t?j(t)(r):N(r)},W.removeAll=e=>W.remove(void 0,e),W.promise=(e,t,r)=>{let n=W.loading(t.loading,{...r,...null==r?void 0:r.loading});return"function"==typeof e&&(e=e()),e.then(e=>{let o=t.success?S(t.success,e):void 0;return o?W.success(o,{id:n,...r,...null==r?void 0:r.success}):W.dismiss(n),e}).catch(e=>{let o=t.error?S(t.error,e):void 0;o?W.error(o,{id:n,...r,...null==r?void 0:r.error}):W.dismiss(n)}),e};var F=1e3,K=(e,t="default")=>{let{toasts:r,pausedAt:n}=M(e,t),o=(0,a.useRef)(new Map).current,i=(0,a.useCallback)((e,t=F)=>{if(o.has(e))return;let r=setTimeout(()=>{o.delete(e),l({type:4,toastId:e})},t);o.set(e,r)},[]);(0,a.useEffect)(()=>{if(n)return;let e=Date.now(),o=r.map(r=>{if(r.duration===1/0)return;let n=(r.duration||0)+r.pauseDuration-(e-r.createdAt);if(n<0){r.visible&&W.dismiss(r.id);return}return setTimeout(()=>W.dismiss(r.id,t),n)});return()=>{o.forEach(e=>e&&clearTimeout(e))}},[r,n,t]);let l=(0,a.useCallback)(j(t),[t]),s=(0,a.useCallback)(()=>{l({type:5,time:Date.now()})},[l]),u=(0,a.useCallback)((e,t)=>{l({type:1,toast:{id:e,height:t}})},[l]),d=(0,a.useCallback)(()=>{n&&l({type:6,time:Date.now()})},[n,l]),c=(0,a.useCallback)((e,t)=>{let{reverseOrder:n=!1,gutter:o=8,defaultPosition:i}=t||{},a=r.filter(t=>(t.position||i)===(e.position||i)&&t.height),l=a.findIndex(t=>t.id===e.id),s=a.filter((e,t)=>t<l&&e.visible).length;return a.filter(e=>e.visible).slice(...n?[s+1]:[0,s]).reduce((e,t)=>e+(t.height||0)+o,0)},[r]);return(0,a.useEffect)(()=>{r.forEach(e=>{if(e.dismissed)i(e.id,e.removeDelay);else{let t=o.get(e.id);t&&(clearTimeout(t),o.delete(e.id))}})},[r,i]),{toasts:r,handlers:{updateHeight:u,startPause:s,endPause:d,calculateOffset:c}}},V=E`
from {
  transform: scale(0) rotate(45deg);
	opacity: 0;
}
to {
 transform: scale(1) rotate(45deg);
  opacity: 1;
}`,J=E`
from {
  transform: scale(0);
  opacity: 0;
}
to {
  transform: scale(1);
  opacity: 1;
}`,H=E`
from {
  transform: scale(0) rotate(90deg);
	opacity: 0;
}
to {
  transform: scale(1) rotate(90deg);
	opacity: 1;
}`,U=x("div")`
  width: 20px;
  opacity: 0;
  height: 20px;
  border-radius: 10px;
  background: ${e=>e.primary||"#ff4b4b"};
  position: relative;
  transform: rotate(45deg);

  animation: ${V} 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)
    forwards;
  animation-delay: 100ms;

  &:after,
  &:before {
    content: '';
    animation: ${J} 0.15s ease-out forwards;
    animation-delay: 150ms;
    position: absolute;
    border-radius: 3px;
    opacity: 0;
    background: ${e=>e.secondary||"#fff"};
    bottom: 9px;
    left: 4px;
    height: 2px;
    width: 12px;
  }

  &:before {
    animation: ${H} 0.15s ease-out forwards;
    animation-delay: 180ms;
    transform: rotate(90deg);
  }
`,B=E`
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
`,Q=x("div")`
  width: 12px;
  height: 12px;
  box-sizing: border-box;
  border: 2px solid;
  border-radius: 100%;
  border-color: ${e=>e.secondary||"#e0e0e0"};
  border-right-color: ${e=>e.primary||"#616161"};
  animation: ${B} 1s linear infinite;
`,X=E`
from {
  transform: scale(0) rotate(45deg);
	opacity: 0;
}
to {
  transform: scale(1) rotate(45deg);
	opacity: 1;
}`,Z=E`
0% {
	height: 0;
	width: 0;
	opacity: 0;
}
40% {
  height: 0;
	width: 6px;
	opacity: 1;
}
100% {
  opacity: 1;
  height: 10px;
}`,q=x("div")`
  width: 20px;
  opacity: 0;
  height: 20px;
  border-radius: 10px;
  background: ${e=>e.primary||"#61d345"};
  position: relative;
  transform: rotate(45deg);

  animation: ${X} 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)
    forwards;
  animation-delay: 100ms;
  &:after {
    content: '';
    box-sizing: border-box;
    animation: ${Z} 0.2s ease-out forwards;
    opacity: 0;
    animation-delay: 200ms;
    position: absolute;
    border-right: 2px solid;
    border-bottom: 2px solid;
    border-color: ${e=>e.secondary||"#fff"};
    bottom: 6px;
    left: 6px;
    height: 10px;
    width: 6px;
  }
`,Y=x("div")`
  position: absolute;
`,G=x("div")`
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  min-width: 20px;
  min-height: 20px;
`,ee=E`
from {
  transform: scale(0.6);
  opacity: 0.4;
}
to {
  transform: scale(1);
  opacity: 1;
}`,et=x("div")`
  position: relative;
  transform: scale(0.6);
  opacity: 0.4;
  min-width: 20px;
  animation: ${ee} 0.3s 0.12s cubic-bezier(0.175, 0.885, 0.32, 1.275)
    forwards;
`,er=({toast:e})=>{let{icon:t,type:r,iconTheme:n}=e;return void 0!==t?"string"==typeof t?a.createElement(et,null,t):t:"blank"===r?null:a.createElement(G,null,a.createElement(Q,{...n}),"loading"!==r&&a.createElement(Y,null,"error"===r?a.createElement(U,{...n}):a.createElement(q,{...n})))},en=e=>`
0% {transform: translate3d(0,${-200*e}%,0) scale(.6); opacity:.5;}
100% {transform: translate3d(0,0,0) scale(1); opacity:1;}
`,eo=e=>`
0% {transform: translate3d(0,0,-1px) scale(1); opacity:1;}
100% {transform: translate3d(0,${-150*e}%,-1px) scale(.6); opacity:0;}
`,ei=x("div")`
  display: flex;
  align-items: center;
  background: #fff;
  color: #363636;
  line-height: 1.3;
  will-change: transform;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.1), 0 3px 3px rgba(0, 0, 0, 0.05);
  max-width: 350px;
  pointer-events: auto;
  padding: 8px 10px;
  border-radius: 8px;
`,ea=x("div")`
  display: flex;
  justify-content: center;
  margin: 4px 10px;
  color: inherit;
  flex: 1 1 auto;
  white-space: pre-line;
`,el=(e,t)=>{let r=e.includes("top")?1:-1,[n,o]=_()?["0%{opacity:0;} 100%{opacity:1;}","0%{opacity:1;} 100%{opacity:0;}"]:[en(r),eo(r)];return{animation:t?`${E(n)} 0.35s cubic-bezier(.21,1.02,.73,1) forwards`:`${E(o)} 0.4s forwards cubic-bezier(.06,.71,.55,1)`}},es=a.memo(({toast:e,position:t,style:r,children:n})=>{let o=e.height?el(e.position||t||"top-center",e.visible):{opacity:0},i=a.createElement(er,{toast:e}),l=a.createElement(ea,{...e.ariaProps},S(e.message,e));return a.createElement(ei,{className:e.className,style:{...o,...r,...e.style}},"function"==typeof n?n({icon:i,message:l}):a.createElement(a.Fragment,null,i,l))});i=a.createElement,f.p=void 0,v=i,b=void 0,w=void 0;var eu=({id:e,className:t,style:r,onHeightUpdate:n,children:o})=>{let i=a.useCallback(t=>{if(t){let r=()=>{n(e,t.getBoundingClientRect().height)};r(),new MutationObserver(r).observe(t,{subtree:!0,childList:!0,characterData:!0})}},[e,n]);return a.createElement("div",{ref:i,className:t,style:r},o)},ed=(e,t)=>{let r=e.includes("top"),n=e.includes("center")?{justifyContent:"center"}:e.includes("right")?{justifyContent:"flex-end"}:{};return{left:0,right:0,display:"flex",position:"absolute",transition:_()?void 0:"all 230ms cubic-bezier(.21,1.02,.73,1)",transform:`translateY(${t*(r?1:-1)}px)`,...r?{top:0}:{bottom:0},...n}},ec=y`
  z-index: 9999;
  > * {
    pointer-events: auto;
  }
`,ef=({reverseOrder:e,position:t="top-center",toastOptions:r,gutter:n,children:o,toasterId:i,containerStyle:l,containerClassName:s})=>{let{toasts:u,handlers:d}=K(r,i);return a.createElement("div",{"data-rht-toaster":i||"",style:{position:"fixed",zIndex:9999,top:16,left:16,right:16,bottom:16,pointerEvents:"none",...l},className:s,onMouseEnter:d.startPause,onMouseLeave:d.endPause},u.map(r=>{let i=r.position||t,l=ed(i,d.calculateOffset(r,{reverseOrder:e,gutter:n,defaultPosition:t}));return a.createElement(eu,{id:r.id,key:r.id,onHeightUpdate:d.updateHeight,className:r.visible?ec:"",style:l},"custom"===r.type?S(r.message,r):o?o(r):a.createElement(es,{toast:r,position:i}))}))}}}]);