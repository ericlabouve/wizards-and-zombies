import AppKit
import AVFoundation
import Speech

// A short-lived agent with its own macOS consent prompts. The game owns the
// session directory. Removing it cancels a pending prompt or recording.
final class Dictation {
    let folder: URL
    let owner: pid_t
    let recognizer = SFSpeechRecognizer(locale: .current)
    let request = SFSpeechAudioBufferRecognitionRequest()
    let engine = AVAudioEngine()
    let deadline = ProcessInfo.processInfo.systemUptime + 30
    var task: SFSpeechRecognitionTask?
    var words = ""
    var tapping = false
    var finishing = false

    init(folder: URL, owner: pid_t) {
        self.folder = folder
        self.owner = owner
    }

    func endAudio() {
        if tapping {
            engine.stop()
            engine.inputNode.removeTap(onBus: 0)
            request.endAudio()
            tapping = false
        }
    }

    func finish(_ error: String = "") -> Never {
        endAudio()
        task?.cancel()
        let text = words.trimmingCharacters(in: .whitespacesAndNewlines)
        let message = error.isEmpty && text.isEmpty ? "No speech heard. Try again or type your spell." : error
        do {
            let reply = try JSONEncoder().encode(["words": message.isEmpty ? text : "", "error": message])
            try reply.write(to: folder.appendingPathComponent("result.json"), options: .atomic)
            exit(0)
        } catch { exit(1) }
    }

    func poll() {
        let files = FileManager.default
        guard kill(owner, 0) == 0, files.fileExists(atPath: folder.path) else {
            endAudio()
            task?.cancel()
            exit(0)
        }
        if finishing { return }
        if ProcessInfo.processInfo.systemUptime >= deadline ||
            files.fileExists(atPath: folder.appendingPathComponent("stop").path) {
            if !tapping { finish("Dictation stopped before recording. Try again or type your spell.") }
            finishing = true
            endAudio()
            DispatchQueue.main.asyncAfter(deadline: .now() + 2) { self.finish() }
        }
    }

    func start() {
        poll()
        Timer.scheduledTimer(withTimeInterval: 0.05, repeats: true) { _ in self.poll() }
        SFSpeechRecognizer.requestAuthorization { status in
            DispatchQueue.main.async {
                self.poll()
                guard status == .authorized else {
                    self.finish("Allow Speech Recognition in Privacy & Security, or type your spell.")
                }
                guard self.recognizer?.supportsOnDeviceRecognition == true else {
                    self.finish("On-device speech isn’t available in this language. Type your spell.")
                }
                AVCaptureDevice.requestAccess(for: .audio) { allowed in
                    DispatchQueue.main.async {
                        self.poll()
                        guard allowed else {
                            self.finish("Allow Microphone in Privacy & Security, or type your spell.")
                        }
                        self.listen()
                    }
                }
            }
        }
    }

    func listen() {
        guard let recognizer = recognizer, recognizer.isAvailable,
              recognizer.supportsOnDeviceRecognition else {
            finish("On-device dictation is unavailable. Type your spell.")
        }
        guard AVCaptureDevice.default(for: .audio) != nil else {
            finish("No microphone found. Type your spell.")
        }
        request.requiresOnDeviceRecognition = true
        request.shouldReportPartialResults = true
        request.taskHint = .dictation
        let input = engine.inputNode
        let format = input.outputFormat(forBus: 0)
        guard format.channelCount > 0, format.sampleRate > 0 else {
            finish("The microphone is unavailable. Type your spell.")
        }
        input.installTap(onBus: 0, bufferSize: 1024, format: format) { [request] buffer, _ in
            request.append(buffer)
        }
        tapping = true
        task = recognizer.recognitionTask(with: request) { result, error in
            DispatchQueue.main.async {
                if let result = result { self.words = result.bestTranscription.formattedString }
                if result?.isFinal == true || error != nil { self.finish() }
            }
        }
        do { try engine.start() }
        catch { finish("Couldn’t start the microphone. Type your spell.") }
    }
}

umask(0o077)
let args = CommandLine.arguments
guard args.count == 3, let id = UUID(uuidString: args[1]), let pid = pid_t(args[2]), pid > 1 else { exit(1) }
let folder = FileManager.default.homeDirectoryForCurrentUser
    .appendingPathComponent(".nightward").appendingPathComponent("voice-" + id.uuidString)
guard FileManager.default.fileExists(atPath: folder.path),
      NSRunningApplication(processIdentifier: pid)?.bundleIdentifier == "local.nightward.Astral" else { exit(1) }
_ = NSApplication.shared
let session = Dictation(folder: folder, owner: pid)
session.start()
NSApp.run()
