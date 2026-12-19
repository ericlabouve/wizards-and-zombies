// Launch the Mac helper as a separate app so its own microphone and speech
// permissions apply. Only a stop marker and a short text reply cross processes.
bool VoiceActive=false;
FProcHandle VoiceLaunch;
FString VoiceFolder;
double VoiceDeadline=0,VoiceNextPoll=0;
void VoiceCancel(){
    if(!VoiceActive)return;
    VoiceActive=false;
    if(VoiceLaunch.IsValid())FPlatformProcess::CloseProc(VoiceLaunch);
    auto& files=IFileManager::Get();
    files.Delete(*(VoiceFolder/TEXT("result.json")));
    files.Delete(*(VoiceFolder/TEXT("stop")));
    files.DeleteDirectory(*VoiceFolder,false,false);
    VoiceFolder.Reset();
}
void VoiceStart(){
    if(VoiceActive)return;
    const FString app=FPlatformMisc::GetEnvironmentVariable(TEXT("NIGHTWARD_VOICE_APP"));
    const FString home=FPlatformMisc::GetEnvironmentVariable(TEXT("HOME"));
    const FString token=FGuid::NewGuid().ToString(EGuidFormats::DigitsWithHyphens);
    VoiceFolder=home/TEXT(".nightward")/(TEXT("voice-")+token);
    if(home.IsEmpty()||app.IsEmpty()||FPaths::IsRelative(app)||app.Contains(TEXT("\""))||
       !app.EndsWith(TEXT("/Nightward Voice.app"))||!FPaths::DirectoryExists(app)||
       !IFileManager::Get().MakeDirectory(*VoiceFolder,false)){
        VoiceResult({},TEXT("Dictation is unavailable. Start with Play.command or type your spell."));
        return;
    }
    const FString args=FString::Printf(TEXT("-n -g -W \"%s\" --args %s %u"),*app,*token,FPlatformProcess::GetCurrentProcessId());
    VoiceLaunch=FPlatformProcess::CreateProc(TEXT("/usr/bin/open"),*args,true,true,true,nullptr,0,nullptr,nullptr);
    VoiceActive=true;
    VoiceNextPoll=0;
    VoiceDeadline=FPlatformTime::Seconds()+35;
    if(!VoiceLaunch.IsValid()){
        VoiceCancel();
        VoiceResult({},TEXT("Couldn’t launch dictation. Type your spell."));
    }
}
void VoiceStop(){
    if(!VoiceActive)return;
    if(!FFileHelper::SaveStringToFile(TEXT("stop"),*(VoiceFolder/TEXT("stop")))){
        VoiceCancel();
        VoiceResult({},TEXT("Couldn’t finish dictation. Type your spell."));
        return;
    }
    VoiceDeadline=FMath::Min(VoiceDeadline,FPlatformTime::Seconds()+5.);
}
void VoiceTick(){
    if(!VoiceActive)return;
    const double now=FPlatformTime::Seconds();
    if(now<VoiceNextPoll)return;
    VoiceNextPoll=now+.06;
    const FString reply=VoiceFolder/TEXT("result.json");
    const bool running=FPlatformProcess::IsProcRunning(VoiceLaunch);
    const int64 size=IFileManager::Get().FileSize(*reply);
    if(size<0&&now<VoiceDeadline&&running)return;
    FString raw,words,problem;
    TSharedPtr<FJsonObject> data;
    if(size<=0||size>32768||!FFileHelper::LoadFileToString(raw,*reply)||
       !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(raw),data)||!data.IsValid()||
       !data->TryGetStringField(TEXT("words"),words)||!data->TryGetStringField(TEXT("error"),problem)){
        words.Reset();
        problem=TEXT("Dictation stopped. Try again or type your spell.");
    }
    VoiceCancel();
    VoiceResult(words,problem);
}
