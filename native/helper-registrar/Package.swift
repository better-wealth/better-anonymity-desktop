// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "helper-registrar",
    platforms: [
        .macOS(.v13),
    ],
    products: [
        .executable(name: "helper-registrar", targets: ["helper-registrar"]),
    ],
    targets: [
        .executableTarget(
            name: "helper-registrar",
            path: "Sources/helper-registrar",
        ),
    ],
)
