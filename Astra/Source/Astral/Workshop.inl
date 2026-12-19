// The personal launcher owns generation, authentication and the only writer.
// Native clients receive a local capability, never a ChatGPT access token.
#include "WorkshopVoice.inl"
bool WorkshopTyping=false,WorkshopOpen=false,PlanReady=false,VoiceHeld=false;
float GodHeld=0;
FString DraftSpell,EditId,RemoveId,PreviewId,WorkshopMessage,WorkshopRevision;
FString Artist,Thinking;
double WorkshopPoll=0,NoticeEnd=0;
TArray<FString> PendingEdits,CanRestore,CanRename;
TArray<TSharedPtr<FJsonObject>> Catalog,StudioJobs;
TSet<FString> Collected;
struct FWorkshopReply {FString Verb,Data;int Code=0;bool Done=false;};
TSharedPtr<FWorkshopReply> WorkshopReply;
FString NativeTicket()const{
    if(QA())return {};
    const FString Library=FPlatformMisc::GetEnvironmentVariable(TEXT("NIGHTWARD_LOCAL_SPELLS"));
    if(!Library.EndsWith(TEXT("/native-spells.json"))||FPaths::IsRelative(Library))return {};
    const FString Path=FPaths::GetPath(Library)/TEXT("native-ticket");
    FString Token;
    if(IFileManager::Get().FileSize(*Path)!=43||!FFileHelper::LoadFileToString(Token,*Path)||Token.Len()!=43)return {};
    for(TCHAR C:Token)if(!FChar::IsAlnum(C)&&C!='-'&&C!='_')return {};
    return Token;
}
static FString WorkshopField(const TSharedPtr<FJsonObject>& Obj,const TCHAR* Key){
    FString Value;if(Obj)Obj->TryGetStringField(Key,Value);return Value;
}
int ArtistIndex()const{
    return Catalog.IndexOfByPredicate([&](const auto& Item){return WorkshopField(Item,TEXT("id"))==Artist;});
}
TArray<FString> ArtistLevels()const{
    TArray<FString> Levels;
    const int i=ArtistIndex();
    if(i>=0)Catalog[i]->TryGetStringArrayField(TEXT("levels"),Levels);
    return Levels;
}
void SelectArtist(int Step=0,bool EffortOnly=false){
    if(Catalog.IsEmpty())return;
    int i=ArtistIndex();
    if(i<0){
        Artist=TEXT("gpt-6.3-astra");
        i=FMath::Max(0,ArtistIndex());
    }
    if(!EffortOnly)i=(i+Step)%Catalog.Num();
    Artist=WorkshopField(Catalog[i],TEXT("id"));
    auto Levels=ArtistLevels();
    if(Levels.IsEmpty())return;
    if(!Levels.Contains(Thinking))Thinking=Levels.Contains(TEXT("medium"))?TEXT("medium"):Levels[0];
    if(EffortOnly)Thinking=Levels[(Levels.IndexOfByKey(Thinking)+1)%Levels.Num()];
    if(Step||EffortOnly){
        GConfig->SetString(TEXT("Nightward"),TEXT("Artist"),*Artist,GGameUserSettingsIni);
        GConfig->SetString(TEXT("Nightward"),TEXT("Thinking"),*Thinking,GGameUserSettingsIni);
        GConfig->Flush(false,GGameUserSettingsIni);
    }
}
void StudioStatus(const FString& Feedback){
    WorkshopMessage=Feedback;
    if(!Menu&&!InGamePanel)Notify(Feedback);
}
int DesignIndex(const FString& Id)const{
    return LocalSpells.IndexOfByPredicate([&](const auto& Entry){return Entry.Id==Id;});
}
FString StudioId()const{return LocalSpells.IsValidIndex(LocalIndex)?LocalSpells[LocalIndex].Id:FString();}
bool StudioPost(const FString& Verb,const FString& Id={},const FString& Job={}){
    const bool Poll=Verb==TEXT("status");
    if(WorkshopReply){if(!Poll)StudioStatus(TEXT("Syncing. Try again in a moment."));return false;}
    const FString Token=NativeTicket();
    if(Token.IsEmpty()){
        PlanReady=false;
        if(!Poll)StudioStatus(TEXT("Start npm run personal and sign in on this Mac."));
        return false;
    }
    auto Body=MakeShared<FJsonObject>();
    Body->SetStringField(TEXT("action"),Verb);
    Body->SetStringField(TEXT("revision"),WorkshopRevision);
    Body->SetStringField(TEXT("profile"),LoadoutProfile());
    if(!Id.IsEmpty())Body->SetStringField(TEXT("id"),Id);
    if(!Job.IsEmpty())Body->SetStringField(TEXT("job"),Job);
    if(Verb==TEXT("create")||Verb==TEXT("restore")){
        if(DraftSpell.TrimStartAndEnd().IsEmpty()){StudioStatus(TEXT("Describe the spell first."));return false;}
        Body->SetStringField(TEXT("text"),DraftSpell.TrimStartAndEnd());
        if(!Artist.IsEmpty())Body->SetStringField(TEXT("model"),Artist);
        if(!Thinking.IsEmpty())Body->SetStringField(TEXT("effort"),Thinking);
    }
    FString Json;
    FJsonSerializer::Serialize(Body,TJsonWriterFactory<>::Create(&Json));
    auto Http=FHttpModule::Get().CreateRequest();
    const FString Origin=TEXT("http://127.0.0.1:8427");
    Http->SetURL(Origin+TEXT("/native/workshop"));
    Http->SetVerb(TEXT("POST"));Http->SetTimeout(6);
    Http->SetHeader(TEXT("Origin"),Origin);Http->SetHeader(TEXT("Content-Type"),TEXT("application/json"));
    Http->SetHeader(TEXT("X-Nightward-Native"),Token);
    Http->SetContentAsString(Json);
    auto Reply=MakeShared<FWorkshopReply>();
    Reply->Verb=Verb;WorkshopReply=Reply;
    Http->OnProcessRequestComplete().BindLambda([Reply](FHttpRequestPtr,FHttpResponsePtr Resp,bool OK){
        if(OK&&Resp.IsValid()&&Resp->GetContent().Num()<4*1024*1024){
            Reply->Code=Resp->GetResponseCode();Reply->Data=Resp->GetContentAsString();
        }
        Reply->Done=true;
    });
    if(!Http->ProcessRequest())Reply->Done=true;
    return true;
}
void StudioReceive(){
    auto Reply=WorkshopReply;WorkshopReply.Reset();
    TSharedPtr<FJsonObject> Data;
    if(Reply->Code==0||!FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Reply->Data),Data)||!Data){
        PlanReady=false;StudioStatus(TEXT("Launcher offline. Sign in with npm run personal."));return;
    }
    if(Reply->Code!=200){StudioStatus(WorkshopField(Data,TEXT("error")));return;}
    PlanReady=true;
    if(Catalog.IsEmpty()){
        GConfig->GetString(TEXT("Nightward"),TEXT("Artist"),Artist,GGameUserSettingsIni);
        GConfig->GetString(TEXT("Nightward"),TEXT("Thinking"),Thinking,GGameUserSettingsIni);
    }
    auto List=[&](const TCHAR* Key,auto& Array){
        Array.Reset();
        const TArray<TSharedPtr<FJsonValue>>* Values;
        if(Data->TryGetArrayField(Key,Values))for(const auto& Value:*Values){
            const TSharedPtr<FJsonObject>* Item;
            if(Value->TryGetObject(Item)&&Item->IsValid())Array.Add(*Item);
        }
    };
    List(TEXT("models"),Catalog);List(TEXT("jobs"),StudioJobs);SelectArtist();
    PendingEdits.Reset();CanRestore.Reset();CanRename.Reset();
    Data->TryGetStringArrayField(TEXT("rename"),CanRename);
    Data->TryGetStringArrayField(TEXT("pending"),PendingEdits);
    Data->TryGetStringArrayField(TEXT("restore"),CanRestore);
    const FString Verb=Reply->Verb;
    const FString Revision=WorkshopField(Data,TEXT("revision"));
    if(Verb==TEXT("create")||Verb==TEXT("restore")){
        DraftSpell.Reset();EditId.Reset();WorkshopMessage.Reset();
    }
    if(Verb==TEXT("remove")||Verb==TEXT("accept")||Verb==TEXT("discard")||Verb==TEXT("restore")){
        StudioStatus(Verb==TEXT("remove")?TEXT("Spell removed."):Verb==TEXT("discard")?TEXT("Original kept."):TEXT("Changes saved."));
    }
    if(Revision.IsEmpty()){
        StudioStatus(TEXT("Library saved. Retrying local import…"));return;
    }
    if(Revision!=WorkshopRevision){
        if(WheelOpen)CloseWheel();
        if(!LoadLocalSpells()){StudioStatus(TEXT("Cannot read the spell library. Retrying…"));return;}
        WorkshopRevision=Revision;PreviewId.Reset();StudioPreview.Reset();RemoveId.Reset();
        if(InGallery())Demonstrate();
    }
    const TSharedPtr<FJsonObject>* PreviewData;
    if(InGallery()&&WorkshopOpen&&Verb==TEXT("preview")&&Data->TryGetObjectField(TEXT("preview"),PreviewData)){
        FLocalSpell Replacement;
        const auto Saved=G.staging[0];
        if(ParseDesign(*PreviewData,LocalIndex,Replacement)&&Replacement.Id==StudioId()&&LocalSpells.IsValidIndex(LocalIndex)){
            PreviewId=Replacement.Id;StudioPreview=MoveTemp(Replacement);Demonstrate();
        }
        G.staging[0]=Saved;
    }
    for(const auto& Job:StudioJobs){
        const auto Key=WorkshopField(Job,TEXT("key"));
        if(Collected.Contains(Key)||!Job->GetBoolField(TEXT("done")))continue;
        const auto Profile=WorkshopField(Job,TEXT("profile"));
        if(!Profile.IsEmpty()&&Profile!=LoadoutProfile())continue;
        Collected.Add(Key);
        const int Index=DesignIndex(WorkshopField(Job,TEXT("result")));
        if(Index<0){StudioStatus(WorkshopField(Job,TEXT("error")));continue;}
        if(Job->GetBoolField(TEXT("notice")))NoticeEnd=FPlatformTime::Seconds()+5;
        const bool Edit=!WorkshopField(Job,TEXT("edit")).IsEmpty();
        if(!Edit){
            const int Keep=LocalIndex;
            UnlockSpell(Index);
            if(InGallery()&&(!PreviewId.IsEmpty()||!EditId.IsEmpty()||WorkshopTyping))LocalIndex=Keep;
        }
        if(InGallery()&&PreviewId.IsEmpty()&&!WorkshopTyping&&EditId.IsEmpty()){
            LocalIndex=Index;Demonstrate();
        }
        StudioStatus(Edit?TEXT("Changes ready to preview."):LocalSpells[Index].Name+TEXT(" ready"));
    }
}
void StudioTick(){
    VoiceTick();
    if(WorkshopReply&&WorkshopReply->Done)StudioReceive();
    const double Now=FPlatformTime::Seconds();
    if(Now<WorkshopPoll||WorkshopReply||QA())return;
    bool Running=false;
    for(const auto& J:StudioJobs)Running|=!J->GetBoolField(TEXT("done"));
    if(Running||InGallery()||(!Menu&&SoloGod&&LocalSolo())){
        WorkshopPoll=Now+(Running?.6:InGallery()?3.:8.);
        StudioPost(TEXT("status"));
    }
}
void RecallOrCreate(){
    DraftSpell.TrimStartAndEndInline();
    if(DraftSpell.IsEmpty())return;
    for(int i=0;i<LocalSpells.Num();i++)if(LocalSpells[i].Name.Equals(DraftSpell,ESearchCase::IgnoreCase)){
        UnlockSpell(i);Notify(LocalSpellLabel());DraftSpell.Reset();return;
    }
    StudioPost(TEXT("create"));
}
void VoiceResult(FString Words,FString ErrorMessage){
    if(!ErrorMessage.IsEmpty()){StudioStatus(ErrorMessage);return;}
    if(Words.IsEmpty()||Words.Len()>200){StudioStatus(TEXT("Use 1 to 200 characters. Try again."));return;}
    DraftSpell=Words;
    if(InGallery())StudioStatus(TEXT("Review the request before creating."));
    else if(!Menu&&SoloGod&&!G.over&&!G.won)RecallOrCreate();
}
bool StudioChar(TCHAR Ch){
    if(!WorkshopTyping)return false;
    if(Ch==8)DraftSpell.LeftChopInline(1);
    else if(Ch>=32&&Ch!=127&&DraftSpell.Len()<200)DraftSpell.AppendChar(Ch);
    return true;
}
bool StudioEditInput(){
    if(!WorkshopTyping)return false;
    if(Tap(EKeys::Escape)||Tap(EKeys::Gamepad_FaceButton_Right)){
        WorkshopTyping=false;DraftSpell.Reset();return true;
    }
    if(Tap(EKeys::Enter)||Tap(EKeys::Gamepad_FaceButton_Bottom)){
        WorkshopTyping=false;if(!Menu)RecallOrCreate();return true;
    }
    if(Menu&&Tap(EKeys::LeftMouseButton)){WorkshopTyping=false;return false;}
    if((PC->IsInputKeyDown(EKeys::LeftCommand)||PC->IsInputKeyDown(EKeys::LeftControl))&&Tap(EKeys::V)){
        FString Paste;FPlatformApplicationMisc::ClipboardPaste(Paste);
        for(TCHAR C:Paste)if(C>=32&&DraftSpell.Len()<200)DraftSpell.AppendChar(C);
    }
    return true;
}
void GodControls(float dt,int spin){
    const bool TapGod=GameTap(EKeys::Gamepad_FaceButton_Top)||GameTap(EKeys::G);
    const bool Held=GameHeld(EKeys::Gamepad_FaceButton_Top)||GameHeld(EKeys::G);
    if(Cinema()||SuppressSpellInput||G.party[Seat].hp<=0||!SoloGod){
        if(!SoloGod&&(TapGod||spin))Notify(TEXT("Enable God Mode in Settings"));
        GodHeld=0;VoiceHeld=false;if(VoiceActive)VoiceCancel();return;
    }
    if(spin)CycleLocalSpell(spin);
    if(TapGod)GodHeld=.001f;
    if(GodHeld>0&&Held){
        GodHeld+=dt;
        if(GodHeld>=.32f&&!VoiceHeld){VoiceHeld=true;VoiceStart();}
    }else if(GodHeld>0){
        if(VoiceHeld)VoiceStop();
        else if(UnlockedSpell(LocalIndex))CastLocalSpell();
        else Notify(TEXT("Hold to dictate or press / to type a spell"));
        VoiceHeld=false;GodHeld=0;
    }
}
template<class TT,class TR>
void DrawCreationStatus(float Mid,TT& say,TR& box){
    if(Menu||InGamePanel||G.over||G.won||Cinema())return;
    const FLinearColor TextColor(.99,.82,.47),BackColor(.008,.013,.036,.93);
    float y=87;
    auto Row=[&](const FString& Label,int Percent){
        box(Mid-204,y,408,42,BackColor);
        say(Mid,y+8,Label,20,TextColor,true,386);
        if(Percent>=0)box(Mid-204,y+38,4.08f*Percent,4,FLinearColor(.36,.77,1));
        y+=47;
    };
    if(WorkshopTyping)Row(DraftSpell.IsEmpty()?TEXT("Spell name or request   ·   Enter to send"):DraftSpell.Right(48)+TEXT("|"),-1);
    if(VoiceActive)Row(TEXT("Listening   ·   Release to finish"),-1);
    if(FPlatformTime::Seconds()<NoticeEnd)Row(TEXT("OpenAi lobotomized your original request due to copyright infringement (ironic)"),-1);
    for(const auto& J:StudioJobs)if(!J->GetBoolField(TEXT("done"))&&WorkshopField(J,TEXT("profile"))==LoadoutProfile())
        Row(WorkshopField(J,TEXT("title")).Left(52),J->GetIntegerField(TEXT("percent")));
}
