/* Advanced 3D viewer using Three.js (GLTF). 
   Replace MODEL_URL with your GLB/GLTF file path (relative or remote).
   Example: const MODEL_URL = './models/shoe.glb';
*/
(() => {
  // --- Basic UI wiring
  const year = document.getElementById('year'); year.textContent = new Date().getFullYear();
  const fallback = document.getElementById('fallback');
  const canvas = document.getElementById('three-canvas');
  const viewer = document.getElementById('viewer');

  // Put your model path here:
  const MODEL_URL = './models/shoe.glb'; // <-- replace with your model

  // Three.js setup
  let scene, renderer, camera, controls, shoe, mixer, clock, autoSpin = false;
  const canvasRect = viewer.getBoundingClientRect();

  function initThree(){
    scene = new THREE.Scene();

    // subtle environment
    scene.background = new THREE.Color(0x071021);

    // Camera
    const fov = 35;
    camera = new THREE.PerspectiveCamera(fov, viewer.clientWidth / viewer.clientHeight, 0.1, 1000);
    camera.position.set(0, 0.8, 2.6);

    // Renderer
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(viewer.clientWidth, viewer.clientHeight);
    renderer.outputEncoding = THREE.sRGBEncoding;

    // Lights
    const hemi = new THREE.HemisphereLight(0xffffff, 0x080820, 0.6);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xffffff, 1.0);
    dir.position.set(2, 4, 2);
    dir.castShadow = true;
    scene.add(dir);

    // ground reflection / contact shadow (soft)
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(10,10), new THREE.ShadowMaterial({ opacity: 0.12 }));
    ground.rotation.x = -Math.PI/2; ground.position.y = -1;
    scene.add(ground);

    // Controls
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.minDistance = 1;
    controls.maxDistance = 6;
    controls.enablePan = false;
    controls.autoRotate = false;

    clock = new THREE.Clock();

    // Load model
    const loader = new THREE.GLTFLoader();
    loader.load(MODEL_URL, gltf => {
      shoe = gltf.scene;
      shoe.traverse(n => { if(n.isMesh){ n.castShadow=true; n.receiveShadow=true; n.material.metalness = n.material.metalness ?? 0.2 }});
      // center & scale
      const box = new THREE.Box3().setFromObject(shoe);
      const size = box.getSize(new THREE.Vector3());
      const max = Math.max(size.x, size.y, size.z);
      const scale = 1.4 / max;
      shoe.scale.setScalar(scale);
      box.setFromObject(shoe);
      const center = box.getCenter(new THREE.Vector3());
      shoe.position.sub(center);
      shoe.position.y -= 0.06;
      scene.add(shoe);

      // animation mixer (if model contains animations)
      if (gltf.animations && gltf.animations.length) {
        mixer = new THREE.AnimationMixer(shoe);
        gltf.animations.forEach(a => mixer.clipAction(a).play());
      }

      // hide fallback
      fallback.style.display = 'none';
      animate();
    }, xhr => {
      // progress
      // console.log( (xhr.loaded / xhr.total * 100) + '% loaded' );
    }, err => {
      console.warn('Model load failed:', err);
      // leave fallback visible
    });

    // Resize
    window.addEventListener('resize', onResize);
  }

  function onResize(){
    const w = viewer.clientWidth, h = viewer.clientHeight;
    camera.aspect = w/h;
    camera.updateProjectionMatrix();
    renderer.setSize(w,h);
  }

  // animation loop
  function animate(){
    requestAnimationFrame(animate);
    const dt = clock.getDelta();
    if (mixer) mixer.update(dt);
    // auto spin (if enabled)
    if (autoSpin && shoe) {
      shoe.rotation.y += 0.4 * dt;
    }
    controls.update();
    renderer.render(scene, camera);
  }

  // UI interactivity
  function initUI(){
    // swatches
    document.querySelectorAll('.swatch').forEach(btn => {
      const col = btn.dataset.color;
      btn.style.background = col;
      btn.addEventListener('click', () => {
        applyColorToModel(col);
        document.querySelectorAll('.swatch').forEach(s => s.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    // autospin toggle
    const autoSpinCheckbox = document.getElementById('autospin');
    autoSpinCheckbox.addEventListener('change', (e) => { autoSpin = e.target.checked; });

    // add-to-cart microanimation
    document.getElementById('addCart').addEventListener('click', (e) => {
      e.target.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-6px)' }, { transform: 'translateY(0)' }], { duration: 350, easing: 'cubic-bezier(.2,.9,.3,1)' });
      // simulate a tiny toast
      showToast('Added to cart');
    });
  }

  function showToast(msg){
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    Object.assign(t.style, {
      position:'fixed', right:'18px', bottom:'18px', background:'#0b1220', color:'#dff3ff', padding:'10px 14px', borderRadius:'10px', boxShadow:'0 10px 30px rgba(2,6,23,0.6)', zIndex:9999
    });
    document.body.appendChild(t);
    setTimeout(()=> t.style.opacity='0', 1800);
    setTimeout(()=> t.remove(), 2400);
  }

  // Coloring function - simple approach: tint the main mesh materials
  function applyColorToModel(hex){
    if (!shoe) return;
    shoe.traverse(node => {
      if (node.isMesh && node.material){
        // clone material to avoid sharing across instances
        const mat = node.material.clone();
        // convert hex string to color
        try {
          mat.color = new THREE.Color(hex);
          // subtle roughness change for contrast
          if ('roughness' in mat) mat.roughness = 0.45;
          node.material = mat;
        } catch (e) {
          // ignore
        }
      }
    });
  }

  // attempt WebGL detection then init
  function hasWebGL(){
    try {
      const c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) { return false; }
  }

  // startup
  if (hasWebGL()){
    try {
      initThree();
    } catch(e){
      console.warn('Three init error', e);
    }
  } else {
    fallback.querySelector('p').textContent = 'WebGL not supported in your browser. Use Chrome/Firefox (latest) or enable hardware acceleration.';
  }
  initUI();

  // small enhancement: pointer hover tilt effect for viewer (CSS 3D micro-interaction)
  let viewerRect;
  viewer.addEventListener('mousemove', (e) => {
    viewerRect = viewer.getBoundingClientRect();
    const x = (e.clientX - viewerRect.left) / viewerRect.width;
    const y = (e.clientY - viewerRect.top) / viewerRect.height;
    const rx = (y - 0.5) * 8; // tilt X
    const ry = (x - 0.5) * -12; // tilt Y
    viewer.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)`;
  });
  viewer.addEventListener('mouseleave', () => viewer.style.transform = 'none');

})();
