// Copy into a Vite project with three@0.187.0. Call once with an empty canvas.
// const demo = createLighting(canvas)
// demo.setStrength(0)  // compare with demo.setStrength(12)
// demo.setBlocked(false)  // remove the caster, then restore it with true
// demo.dispose()  // before reusing the canvas
import * as THREE from 'three'

export function createLighting(canvas) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true})
  renderer.shadowMap.enabled = true
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
  renderer.setSize(640, 360)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(45, 640 / 360, 0.1, 30)
  camera.position.set(4, 4, 6)
  camera.lookAt(0, 0, 0)

  const material = new THREE.MeshStandardMaterial({color: 0xdddddd, roughness: 0.55})
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), material)
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material)
  box.position.y = 0.5
  box.castShadow = box.receiveShadow = true

  const light = new THREE.SpotLight(0xffedd0, 12, 8, Math.PI / 4, 0.35, 2)
  light.position.set(-2, 3, 1)
  light.castShadow = true
  light.shadow.mapSize.set(1024, 1024)
  scene.add(floor, box, light, light.target)
  const draw = () => renderer.render(scene, camera)
  draw()
  return {
    setStrength(value) {
      light.intensity = value
      draw()
    },
    setBlocked(value) {
      box.visible = value
      draw()
    },
    dispose() {
      floor.geometry.dispose()
      box.geometry.dispose()
      material.dispose()
      light.dispose()
      renderer.dispose()
    }
  }
}
