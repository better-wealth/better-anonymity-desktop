import Foundation
import ServiceManagement

struct RegistrarPayload: Encodable {
    let status: String
    let message: String
    let supported: Bool
    let available: Bool
    let registered: Bool
    let method: String
    let plistName: String
    let serviceStatus: String?
    let binaryPath: String?
}

enum RegistrarCommand: String {
    case status
    case register
    case unregister
}

func printPayload(_ payload: RegistrarPayload) {
    let encoder = JSONEncoder()
    encoder.outputFormatting = [.sortedKeys]

    if let data = try? encoder.encode(payload), let text = String(data: data, encoding: .utf8) {
        print(text)
    } else {
        print("{\"status\":\"error\",\"message\":\"Failed to encode registrar payload.\",\"supported\":true,\"available\":false,\"registered\":false,\"method\":\"smappservice\",\"plistName\":\"unknown\",\"serviceStatus\":null,\"binaryPath\":null}")
    }
}

func parseArguments() -> (RegistrarCommand, String) {
    let args = Array(CommandLine.arguments.dropFirst())
    let command = RegistrarCommand(rawValue: args.first ?? "status") ?? .status

    var plistName = ProcessInfo.processInfo.environment["ANONSURF_HELPER_PLIST"] ?? "com.betterwealth.better-anonymity-desktop.helper.plist"
    if let index = args.firstIndex(of: "--plist"), args.indices.contains(index + 1) {
        plistName = args[index + 1]
    }

    return (command, plistName)
}

func serviceStatusName(_ service: SMAppService) -> String {
    switch service.status {
    case .notRegistered:
        return "notRegistered"
    case .enabled:
        return "enabled"
    case .requiresApproval:
        return "requiresApproval"
    case .notFound:
        return "notFound"
    @unknown default:
        return "unknown"
    }
}

let (command, plistName) = parseArguments()
let binaryPath = CommandLine.arguments.first

if #available(macOS 13.0, *) {
    let service = SMAppService.daemon(plistName: plistName)

    do {
        switch command {
        case .status:
            let statusName = serviceStatusName(service)
            let registered = statusName == "enabled" || statusName == "requiresApproval"
            let message: String
            switch statusName {
            case "enabled":
                message = "Privileged helper is registered and enabled."
            case "requiresApproval":
                message = "Privileged helper is registered but still requires admin approval in System Settings."
            case "notRegistered", "notFound":
                message = "Privileged helper is not registered."
            default:
                message = "Privileged helper registration state is unknown."
            }

            printPayload(
                RegistrarPayload(
                    status: "success",
                    message: message,
                    supported: true,
                    available: true,
                    registered: registered,
                    method: "smappservice",
                    plistName: plistName,
                    serviceStatus: statusName,
                    binaryPath: binaryPath,
                )
            )
        case .register:
            try service.register()
            printPayload(
                RegistrarPayload(
                    status: "success",
                    message: "Requested helper registration with SMAppService. If macOS requires approval, complete it in System Settings > Login Items.",
                    supported: true,
                    available: true,
                    registered: true,
                    method: "smappservice",
                    plistName: plistName,
                    serviceStatus: serviceStatusName(service),
                    binaryPath: binaryPath,
                )
            )
        case .unregister:
            try service.unregister()
            printPayload(
                RegistrarPayload(
                    status: "success",
                    message: "Requested helper unregistration with SMAppService.",
                    supported: true,
                    available: true,
                    registered: false,
                    method: "smappservice",
                    plistName: plistName,
                    serviceStatus: serviceStatusName(service),
                    binaryPath: binaryPath,
                )
            )
        }
    } catch {
        printPayload(
            RegistrarPayload(
                status: "error",
                message: String(describing: error),
                supported: true,
                available: true,
                registered: false,
                method: "smappservice",
                plistName: plistName,
                serviceStatus: serviceStatusName(service),
                binaryPath: binaryPath,
            )
        )
    }
} else {
    printPayload(
        RegistrarPayload(
            status: "error",
            message: "SMAppService requires macOS 13 or later.",
            supported: false,
            available: false,
            registered: false,
            method: "unavailable",
            plistName: plistName,
            serviceStatus: nil,
            binaryPath: binaryPath,
        )
    )
}
