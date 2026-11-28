// swift-tools-version: 5.9

import PackageDescription

let package = Package(
    name: "share_sheet",
    platforms: [
        .iOS("15.0")
    ],
    products: [
        .library(name: "share-sheet", targets: ["share_sheet"])
    ],
    dependencies: [
        .package(name: "FlutterFramework", path: "../FlutterFramework")
    ],
    targets: [
        .target(
            name: "share_sheet",
            dependencies: [
                .product(name: "FlutterFramework", package: "FlutterFramework")
            ],
            resources: [
                .process("PrivacyInfo.xcprivacy"),
            ]
        )
    ]
)
