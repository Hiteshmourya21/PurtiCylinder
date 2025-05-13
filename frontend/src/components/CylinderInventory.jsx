import { Package } from "lucide-react"

export default function CylinderInventory({ inventory, title = "Cylinder Inventory" }) {
  // Get cylinder sizes from inventory
  const cylinderSizes = Object.keys(inventory.filled || {}).sort((a, b) => Number(a) - Number(b))

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center mb-4">
        <Package className="w-5 h-5 mr-2 text-gray-500" />
        <h2 className="text-lg font-semibold">{title}</h2>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div>
          <h3 className="font-medium text-blue-600 mb-3">Filled Cylinders</h3>
          <div className="space-y-2">
            {cylinderSizes.map((size) => (
              <div key={`filled-${size}`} className="flex justify-between items-center">
                <div className="flex items-center">
                  <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center mr-2">
                    <span className="text-blue-600 text-xs font-medium">{size}</span>
                  </div>
                  <span>{size} kg</span>
                </div>
                <span className="font-semibold">{inventory.filled[size]}</span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h3 className="font-medium text-amber-600 mb-3">Empty Cylinders</h3>
          <div className="space-y-2">
            {cylinderSizes.map((size) => (
              <div key={`empty-${size}`} className="flex justify-between items-center">
                <div className="flex items-center">
                  <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center mr-2">
                    <span className="text-amber-600 text-xs font-medium">{size}</span>
                  </div>
                  <span>{size} kg</span>
                </div>
                <span className="font-semibold">{inventory.empty[size]}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 text-sm text-gray-500">Last updated: {new Date(inventory.lastUpdated).toLocaleString()}</div>
    </div>
  )
}
