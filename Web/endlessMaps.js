import originals from './layouts.json'
import orrery from './orreryLayout.json'

// The gap keeps the menu key equal to the simulation, save and wire ID.
// Array.map / forEach skip Adventure's reserved slot 3.
export default [...originals, , orrery]
