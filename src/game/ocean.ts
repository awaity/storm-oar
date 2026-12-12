import * as T from 'three'
import { texture, type Engine, type Host } from './stage'
import { harbor, routes, Voyage } from './voyage'

export const instruments = () => ({
  distance: harbor,
  hp: 4,
  roll: 0,
  bob: 0,
  yaw: 0,
  paddle: 0,
  side: 0,
  damage: false,
  time: 0,
  heading: 0,
  lanterns: 0,
  chain: 0,
  longest: 0,
  inTime: false,
  beat: 0,
  squall: false,
  speed: '0.0',
})
function oceanSurface(map: T.Texture) {
  map.wrapS = map.wrapT = T.RepeatWrapping
  const geometry = new T.PlaneGeometry(1, 1, 224, 236)
  const positions = geometry.attributes.position!
  // Keep vertices close to the bow, where the wave crests are most visible.
  for (let i = 0; i < positions.count; i++) {
    const v = positions.getY(i) + 0.5
    positions.setXYZ(i, positions.getX(i) * (32 + v * v * 270), 0, 3 - 148 * v * v)
  }
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { clock: { value: 0 }, waveMap: { value: map }, flash: { value: 0 }, gust: { value: 0 } },
    vertexShader: `
      uniform float clock,gust;
      varying vec3 pos;
      varying vec3 slope;
      varying float distanceZ;
      void main(){
        vec3 p=(modelMatrix*vec4(position,1.)).xyz;
        float t=clock;
        vec4 angle=vec4(p.z*.69+p.x*.28-t*1.9,p.z*.45-p.x*.32-t*1.22,p.z*1.65+p.x*.9-t*3.4,p.x*2.5-p.z*2.6+t*4.2);
        vec4 weights=vec4(.41,.33,.135,.062);
        float swell=p.z*.314+.11*p.x-t*1.22;
        float power=.16+.29*gust;
        p.y=dot(sin(angle),weights)+sin(swell)*power;
        vec4 slopes=cos(angle)*weights;
        vec2 grad=vec2(dot(slopes,vec4(.28,-.32,.9,2.5)),dot(slopes,vec4(.69,.45,1.65,-2.6))) + vec2(.11,.314)*cos(swell)*power;
        grad*=1.+pow(max(p.y,0.),2.)*.69;
        slope=vec3(-grad.x,1.,-grad.y);
        p.y+=pow(max(p.y,0.),3.)*.23;
        pos=p;distanceZ=cameraPosition.z-p.z;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 pos;
      varying vec3 slope;
      varying float distanceZ;
      uniform sampler2D waveMap;
      uniform float clock,flash,gust;
      void main(){
        vec2 uv=pos.xz*.083;
        vec3 normal=normalize(slope);
        vec2 micro=texture2D(waveMap,uv.yx*2.7+vec2(-.11,.16)*clock).gb;
        normal=normalize(normal+vec3((micro.x-.032)*2.,0.,(micro.y-.05)*2.));
        float d=texture2D(waveMap,uv*.54+vec2(.04,-.08)*clock).g;
        vec3 ripple=texture2D(waveMap,uv+vec2(.02,-.22)*clock+d*1.46).rgb;
        float f=smoothstep(.42,.88,pos.y+d*3.+ripple.b*2.);
        float light=clamp(normal.z*.9+.3,0.,1.);
        vec3 color=vec3(.001,.004,.007)+ripple*(.32+light*.85)+vec3(.028,.055,.068)*f*(.4+light);
        color+=vec3(.37,.5,.62)*smoothstep(.6,1.,f)*(smoothstep(.04,.18,ripple.b+d))*.8;
        vec3 eye=normalize(cameraPosition-pos);
        float fresnel=pow(1.-clamp(dot(normal,eye),0.,1.),4.);
        float foam=smoothstep(.56,1.2,pos.y+ripple.b*2.+micro.y*2.+gust*.07);
        float spec=pow(max(0.,dot(reflect(-eye,normal),normalize(vec3(-.5,.35,-1.)))),44.);
        color+=vec3(.037,.075,.09)*fresnel+vec3(.24,.31,.38)*spec;
        color=mix(color,vec3(.42,.59,.68),foam*clamp((micro.y+ripple.b)*5.,.05,.91));
        color+=vec3(.14,.052,.005)*exp(-.4*distanceZ)*pow(max(0.,1.-abs(pos.x-cameraPosition.x+.38)*.55),4.);
        color+=vec3(.02,.014,.006)*max(0.,1.-distanceZ*.21);
        color=mix(color,vec3(.072,.12,.16),smoothstep(5.,95.,distanceZ));
        gl_FragColor=vec4(color*(1.+flash*1.8),1.);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  return mesh
}

function beacon() {
  const group = new T.Group()
  const stone = new T.MeshStandardMaterial({ color: 0x929898 })
  const red = new T.MeshStandardMaterial({ color: 0x7f3023 })
  function cylinder(top: number, bottom: number, h: number, y: number, material: T.Material) {
    const m = new T.Mesh(new T.CylinderGeometry(top, bottom, h, 16), material)
    m.position.y = y
    group.add(m)
  }
  cylinder(4.2, 6, 13, 6, stone)
  cylinder(3.2, 4.2, 7, 16, red)
  cylinder(2.9, 3.2, 5, 22, stone)
  cylinder(4, 4, 0.8, 24.5, red)
  cylinder(2.35, 2.35, 3.8, 26, new T.MeshBasicMaterial({ color: 0xffe0a2, fog: false }))
  cylinder(0.1, 3.7, 3, 29.5, red)
  group.position.set(0, 0, -harbor - 33)
  return group
}
function halo() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!,
    glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  glow.addColorStop(0, '#fffbe2')
  glow.addColorStop(0.12, '#ffca64cc')
  glow.addColorStop(0.38, '#ffa45147')
  glow.addColorStop(1, '#ff803000')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 128, 128)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return new T.SpriteMaterial({
    map,
    transparent: true,
    fog: false,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
}

export async function ocean(host: Host, hud: ReturnType<typeof instruments>): Promise<Engine> {
  const { held, renderer, sound, reduced } = host
  const [waves, storm, flash] = await Promise.all(['ripples', 'storm', 'flash'].map(texture))
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(57, 1, 0.09, 550)
  scene.fog = new T.FogExp2(0x49606c, 0.012)
  const water = oceanSurface(waves)
  scene.add(water)
  const skyline = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ map: storm, fog: false }),
  )
  const bolt = new T.Mesh(
    skyline.geometry,
    new T.MeshBasicMaterial({ map: flash, fog: false, transparent: true, depthWrite: false }),
  )
  scene.add(skyline, bolt)
  const ambient = new T.HemisphereLight(0xbed4ea, 0x263746, 1.2)
  scene.add(ambient)
  const moon = new T.DirectionalLight(0xaff2ff, 1.35)
  moon.position.set(-10, 11, -7)
  scene.add(moon)
  const glow = halo(),
    tower = beacon(),
    light = new T.Sprite(glow)
  light.position.y = 26
  tower.add(light)
  scene.add(tower)
  const rockMat = new T.MeshStandardMaterial({
    color: 0x96a6ad,
    map: waves,
    bumpMap: waves,
    bumpScale: 1.2,
    roughness: 0.65,
  })
  const crag = new T.SphereGeometry(1, 38, 26)
  const attr = crag.attributes.position!
  for (let i = 0; i < attr.count; i++) {
    const p = new T.Vector3().fromBufferAttribute(attr, i)
    const n =
      Math.sin(p.z * 5 + p.x * 2) * 0.13 +
      Math.sin(p.y * 16 - p.z * 14) * 0.06 +
      Math.sin(p.x * 51 + p.y * 27) * 0.037
    p.multiplyScalar(0.97 + n)
    attr.setXYZ(i, p.x, p.y, p.z)
  }
  crag.computeVertexNormals()
  function rock(x: number, z: number, r: number) {
    const stone = new T.Mesh(crag, rockMat)
    stone.scale.set(r, r * 0.68, r * 0.92)
    stone.rotation.y = z
    stone.position.set(x, -0.32, -z)
    scene.add(stone)
    return stone
  }
  const hazards = Array.from({ length: Math.max(...routes.map((r) => r.reefs.length)) }, () =>
    rock(0, 0, 1),
  )
  for (let i = 0; i < 37; i++)
    rock((i % 2 ? 1 : -1) * (23 + 6 * Math.sin(i)), i * 11, 5 + 2 * Math.sin(3 * i))
  const port = new T.Group()
  scene.add(port)
  port.add(tower)
  for (let i = 0; i < 8; i++) port.add(rock((i - 4) * 7, harbor + 33, 9))
  const markers = Array.from({ length: Math.max(...routes.map((r) => r.buoys.length)) }, () => {
    const m = new T.Mesh(
      new T.CylinderGeometry(0.28, 0.48, 1.3, 9),
      new T.MeshStandardMaterial({ color: 0xe36931 }),
    )
    const bulb = new T.Sprite(glow)
    bulb.scale.setScalar(3.8)
    bulb.position.y = 0.72
    m.add(bulb)
    scene.add(m)
    return m
  })
  for (const x of [-6, 6]) {
    const pier = new T.Mesh(new T.BoxGeometry(1.2, 2, 13), rockMat)
    pier.position.set(x, 0, -harbor - 4)
    const lamp = new T.Sprite(glow)
    lamp.position.set(0, 1.9, 6)
    lamp.scale.setScalar(4.5)
    pier.add(lamp)
    port.add(pier)
  }
  const rain = new T.BufferGeometry(),
    drops = new T.BufferAttribute(new Float32Array(6 * (reduced ? 100 : 650)), 3)
  rain.setAttribute('position', drops)
  const sheet = new T.LineSegments(
    rain,
    new T.LineBasicMaterial({ transparent: true, opacity: 0.135, color: 0xcadbea, depthWrite: false }),
  )
  sheet.frustumCulled = false
  scene.add(sheet)
  const sprayGeo = new T.BufferGeometry(),
    sprayPos = new T.BufferAttribute(new Float32Array(3 * 480), 3)
  sprayGeo.setAttribute('position', sprayPos)
  const spray = new T.Points(
    sprayGeo,
    new T.PointsMaterial({
      size: 0.045,
      transparent: true,
      alphaMap: glow.map,
      color: 0xdaf5ff,
      opacity: 0.55,
      depthWrite: false,
    }),
  )
  spray.frustumCulled = false
  spray.visible = !reduced
  scene.add(spray)
  let v = new Voyage(),
    time = 0,
    delay = 4.6,
    lightning = 0
  function row(direction: number, manual = true) {
    if (v.stroke(direction, manual)) {
      sound.play(1300, 185, 0.75, 0.55, true)
      if (v.chain) sound.play(420, 600 + v.chain * 15, 0.16, 0.24)
    }
  }
  function frame(dt: number, playing: boolean) {
    time += reduced && !playing ? 0 : dt
    if (playing) {
      const left = held.has('KeyA') || held.has('ArrowLeft'),
        right = held.has('KeyD') || held.has('ArrowRight')
      if (left || right || held.has('Space') || held.has('KeyW') || held.has('ArrowUp'))
        row(+right - +left, false)
      const hp = v.hp,
        n = v.taken.size
      v.step(dt)
      if (v.hp < hp) sound.play(180, 45, 0.64, 0.78)
      if (v.taken.size !== n) sound.play(630, 940, 0.55)
      sound.air(1560 + Math.sin(time * 1.2) * 710, 0.22)
    }
    if (!reduced) {
      delay -= dt
      lightning = Math.max(0, lightning - dt * 1.45)
      if (delay < 0) {
        lightning = 1
        delay = 7 + Math.random() * 6 - v.storm * 2.4
        if (playing) sound.play(350, 66, 2.85, 1.5, true)
      }
    }
    const bob =
      (Math.sin(time * 1.86) * 0.66 + Math.sin(3.14 * time) * 0.28) *
      (reduced ? 0.18 : 1 + v.storm * 0.29)
    const roll = (Math.sin(time * 1.07) * 0.028 + v.vx * 0.009) * (reduced ? 0.12 : 1)
    camera.position.set(v.x, 1.91 + bob * 0.39, -v.z)
    camera.rotation.set(-0.115 + bob * 0.045, -v.vx * 0.019, roll, 'YXZ')
    water.position.set(v.x, 0, -v.z)
    water.material.uniforms.clock!.value = time
    water.material.uniforms.flash!.value = lightning
    water.material.uniforms.gust.value = v.storm
    spray.position.copy(camera.position)
    if (!reduced) {
      const strength = 0.24 + v.speed * 0.045 + v.storm * 0.3 + v.splash * 0.5 + v.push * 0.28
      for (let i = 0; i < sprayPos.count; i++) {
        const f = (time * 1.45 + i * 0.618) % 1
        const x = (i % 2 ? 1 : -1) * (0.52 + f * (0.62 + Math.sin(i) * 0.43))
        const y = -1.11 + strength * (1 + 0.61 * Math.sin(i * 31)) * 4 * f * (1 - f)
        sprayPos.setXYZ(i, x, y, -2 + f * 1.2 + Math.sin(i * 14) * 0.28)
      }
      sprayPos.needsUpdate = true
    }
    const skyHeight = camera.aspect < 1 ? 368 : 288
    skyline.position.set(v.x, skyHeight / 2 - 38, -v.z - 365)
    skyline.scale.set(Math.max(950, 560 * camera.aspect), skyHeight, 1)
    bolt.position.copy(skyline.position)
    bolt.position.z += 0.5
    bolt.scale.copy(skyline.scale)
    bolt.material.opacity = lightning * 0.86
    ambient.intensity = 1.2 + lightning * 2
    markers.forEach((m, i) => {
      m.visible = i < v.route.buoys.length && !v.taken.has(i)
      m.position.y = 0.41 + 0.29 * Math.sin(time * 2 + i)
    })
    light.scale.setScalar(
      (9 + Math.max(0, v.route.harbor - v.z) * 0.092) * (1 + 0.23 * Math.sin(time * 2.4)),
    )
    sheet.position.copy(camera.position)
    for (let i = 0; i < drops.count; i += 2) {
      const y = 8 - ((time * 10.7 + i * 3.133) % 16),
        x = ((i * 138.7) % 41) - 20.5 - 0.26 * y,
        z = -0.75 - ((i * 17.53) % 18)
      drops.setXYZ(i, x, y, z)
      drops.setXYZ(i + 1, x + 0.105, y - 0.38, z)
    }
    drops.needsUpdate = true
    Object.assign(hud, {
      distance: Math.ceil(v.route.harbor - v.z),
      chain: v.chain,
      longest: v.longest,
      inTime: v.inTime,
      beat: v.beat > 1 ? 0 : v.beat,
      squall: v.storm > 0.95,
      speed: v.speed.toFixed(1),
      time: v.time,
      hp: v.hp,
      paddle: Math.sin(v.push * Math.PI),
      side: v.side,
      roll,
      bob,
      yaw: v.vx,
      damage: v.splash > 1,
      heading: Math.abs(v.x) > 5.4 ? Math.sign(-v.x) : 0,
      lanterns: v.taken.size,
    })
    renderer.render(scene, camera)
    if (v.over) host.end(v.moored, v.time)
  }
  return {
    frame,
    reset(level) {
      v = new Voyage(level)
      delay = 4.6
      lightning = 0
      port.position.z = harbor - v.route.harbor
      skyline.material.color.set([0xffffff, 0xd0e4ff, 0x95aacc][level])
      hazards.forEach((rock, i) => {
        const point = v.route.reefs[i]
        rock.visible = !!point
        if (!point) return
        const [x, z, r] = point
        rock.position.set(x, -0.24, -z)
        rock.scale.set(r, r * 0.71, r * 0.95)
        rock.rotation.y = z
      })
      v.route.buoys.forEach(([x, z], i) => markers[i].position.set(x, 0.45, -z))
    },
    key(k) {
      if (['KeyA', 'ArrowLeft'].includes(k)) row(-1)
      if (['KeyD', 'ArrowRight'].includes(k)) row(1)
      if (['Space', 'KeyW', 'ArrowUp'].includes(k)) row(0)
    },
    resize(a) {
      camera.aspect = a
      camera.fov = a < 1 ? 78 : 57
      camera.updateProjectionMatrix()
    },
  }
}
