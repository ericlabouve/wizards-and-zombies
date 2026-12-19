enum StudioOptions {
    EnterStudio=700,DescribeSpell,RecordSpell,BuildSpell,SelectArtistId,SelectEffort,Usage,
    EditSpell,RestoreSpell,RemoveSpell,CompareEdit,AcceptChanges,DiscardChanges,ConnectPlan,ResultSlot=720
};
void EndComparison(){
    if(PreviewId.IsEmpty())return;
    PreviewId.Reset();StudioPreview.Reset();Demonstrate();
}
bool StudioAction(int Id){
    if(Id==EnterStudio){
        WorkshopOpen=true;Selected=DescribeSpell;WorkshopPoll=0;RemoveId.Reset();EditId.Reset();
        WorkshopMessage.Reset();DraftSpell.Reset();return true;
    }
    if(!WorkshopOpen)return false;
    if(Id!=RemoveSpell)RemoveId.Reset();
    const FString Target=StudioId();
    switch(Id){
    case Back:
        EndComparison();WorkshopOpen=WorkshopTyping=false;VoiceCancel();Selected=EnterStudio;EditId.Reset();DraftSpell.Reset();return true;
    case DescribeSpell:WorkshopTyping=true;return true;
    case RecordSpell:if(VoiceActive)VoiceStop();else VoiceStart();return true;
    case SelectArtistId:SelectArtist(1);return true;
    case SelectEffort:SelectArtist(0,true);return true;
    case Usage:FPlatformProcess::LaunchURL(TEXT("https://chatgpt.com/settings/usage"),nullptr,nullptr);return true;
    case ConnectPlan:WorkshopPoll=0;StudioStatus(TEXT("Checking the personal launcher…"));if(NativeTicket().IsEmpty())StudioStatus(TEXT("Run npm run personal and sign in on this Mac."));return true;
    case BuildSpell:StudioPost(TEXT("create"),EditId);return true;
    case EditSpell:
        EditId=EditId.IsEmpty()?Target:FString();DraftSpell.Reset();WorkshopTyping=!EditId.IsEmpty();return true;
    case RestoreSpell:StudioPost(TEXT("restore"),Target);return true;
    case RemoveSpell:
        if(!Target.IsEmpty()&&RemoveId==Target){StudioPost(TEXT("remove"),Target);RemoveId.Reset();}
        else RemoveId=Target;
        return true;
    case CompareEdit:if(!PreviewId.IsEmpty())EndComparison();else StudioPost(TEXT("preview"),Target);return true;
    case AcceptChanges:StudioPost(TEXT("accept"),Target);return true;
    case DiscardChanges:StudioPost(TEXT("discard"),Target);return true;
    default:break;
    }
    if(StudioJobs.IsValidIndex(Id-ResultSlot)){
        const auto& Job=StudioJobs[Id-ResultSlot];
        if(!Job->GetBoolField(TEXT("done")))return true;
        EndComparison();
        if(!WorkshopField(Job,TEXT("error")).IsEmpty()){
            DraftSpell=WorkshopField(Job,TEXT("retry"));EditId=WorkshopField(Job,TEXT("edit"));
            StudioPost(TEXT("create"),EditId);return true;
        }
        int i=DesignIndex(WorkshopField(Job,TEXT("result")));
        if(i>=0){LocalIndex=i;Demonstrate();StudioPost(TEXT("dismiss"),{},WorkshopField(Job,TEXT("key")));}
        return true;
    }
    return false;
}
// Exercise both orderings of a delayed review response, without a microphone,
// plan, library writer or remote endpoint. Only used by verify.py vaultreview.
void StudioReviewTest(){
    if(!LocalSpells.IsValidIndex(LocalIndex))return;
    const auto Original=LocalSpells[LocalIndex].Json;
    auto Review=MakeShared<FJsonObject>();
    Review->Values=Original->Values;
    Review->SetStringField(TEXT("effort"),TEXT("test"));
    auto Data=MakeShared<FJsonObject>();
    Data->SetStringField(TEXT("revision"),TEXT("fixture"));
    Data->SetObjectField(TEXT("preview"),Review);
    Data->SetArrayField(TEXT("pending"),{MakeShared<FJsonValueString>(StudioId())});
    auto Sample=MakeShared<FJsonObject>();
    Sample->SetStringField(TEXT("id"),TEXT("test artist"));
    Sample->SetArrayField(TEXT("levels"),{MakeShared<FJsonValueString>(TEXT("medium"))});
    Data->SetArrayField(TEXT("models"),{MakeShared<FJsonValueObject>(Sample)});
    auto Receive=[&](){
        WorkshopReply=MakeShared<FWorkshopReply>();WorkshopReply->Code=200;
        WorkshopReply->Verb=TEXT("preview");
        FJsonSerializer::Serialize(Data,TJsonWriterFactory<>::Create(&WorkshopReply->Data));
        StudioReceive();
    };
    WorkshopRevision=TEXT("fixture");
    Activate(EnterStudio);Activate(Back);Receive();
    if(WorkshopOpen||StudioPreview.IsSet()||PracticeDesign().Json!=Original)return;
    Activate(EnterStudio);Receive();
    if(!StudioPreview.IsSet()||PracticeDesign().Json==Original||LocalSpells[LocalIndex].Json!=Original)return;
    Activate(CompareEdit);
    if(StudioPreview.IsSet()||PracticeDesign().Json!=Original)return;
    Receive();
    Selected=CompareEdit;
    UE_LOG(LogTemp,Display,TEXT("ASTRA STUDIO isolated edit preview passed"));
}
template<class TT,class TR,class TB,class TK>
void DrawStudio(float x,float y,float w,TT& text,TR& rect,TB& button,TK& key){
    const FLinearColor GoldArt(1,.7,.32),BlueArt(.29,.84,1),Pale(.79,.86,.94);
    auto Btn=[&](int Id,float Left,float Top,float Width,const FString& Label,bool Strong=false){
        button(Id,x+Left,y+Top,Width,39,Label,Strong);
    };
    auto Line=[&](float Top,const FString& Msg,FLinearColor TintColor){
        text(x+3,y+Top,Msg,18,TintColor,false,false,w-6);
    };
    Line(166,PlanReady?TEXT("CHATGPT PLAN     /     GOD MODE WORKSHOP"):TEXT("OFFLINE     /     Sign in with npm run personal on this Mac"),GoldArt);
    if(PlanReady){
        Btn(SelectArtistId,0,184,242,Artist);
        Btn(SelectEffort,252,184,162,Thinking);
    }else Btn(ConnectPlan,0,184,414,TEXT("Check connection"));
    Btn(Usage,424,184,w-424,TEXT("Manage usage"));
    const int EditingIndex=DesignIndex(EditId);
    const FString Prompt=EditingIndex>=0?TEXT("Change ")+LocalSpells[EditingIndex].Name:TEXT("Describe a new spell");
    key(DescribeSpell,x,y+234,w,46,false,WorkshopTyping,BlueArt);
    text(x+12,y+257,DraftSpell.IsEmpty()&&!WorkshopTyping?Prompt:DraftSpell.Right(72)+(WorkshopTyping?TEXT("|"):TEXT("")),20,Pale,false,false,w-24);
    Btn(RecordSpell,0,289,196,VoiceActive?TEXT("Finish dictation"):TEXT("Dictate"));
    Btn(BuildSpell,206,289,w-206,EditingIndex>=0?TEXT("Preview changes"):TEXT("Create spell"),PlanReady);
    for(int i=0;i<3;i++){
        const float top=343+42*i;
        if(!StudioJobs.IsValidIndex(i)){
            rect(x,y+top,w,36,FLinearColor(.022,.043,.064));
            Line(top+18,FString::Printf(TEXT("   %d     Available"),i+1),Pale);continue;
        }
        const auto& Job=StudioJobs[i];
        const bool Done=Job->GetBoolField(TEXT("done"));
        const FString ErrorText=WorkshopField(Job,TEXT("error"));
        const float Percent=FMath::Clamp(float(Job->GetNumberField(TEXT("percent"))),0.f,100.f);
        key(ResultSlot+i,x,y+top,w,36,false,false,BlueArt);
        text(x+11,y+top+17,WorkshopField(Job,TEXT("title")).Left(60),18,Pale,false,false,w-130);
        if(Done)text(x+w-60,y+top+17,ErrorText.IsEmpty()?TEXT("View"):TEXT("Retry"),18,GoldArt,false,true);
        else rect(x,y+top+33,w*Percent*.01f,3,BlueArt);
    }
    const FString Id=StudioId();
    if(!Id.IsEmpty()){
        Line(489,(PreviewId.IsEmpty()?TEXT("ORIGINAL     /     "):TEXT("PREVIEW     /     "))+LocalSpells[LocalIndex].Name,GoldArt);
        if(PlanReady&&PendingEdits.Contains(Id)){
            Btn(CompareEdit,0,508,208,PreviewId.IsEmpty()?TEXT("Preview edit"):TEXT("Show original"));
            Btn(AcceptChanges,218,508,180,TEXT("Accept edit"));
            Btn(DiscardChanges,408,508,w-408,TEXT("Discard edit"));
        }else if(PlanReady){
            Btn(EditSpell,0,508,186,EditId.IsEmpty()?TEXT("Edit spell"):TEXT("Cancel edit"));
            if(CanRestore.Contains(Id))Btn(RestoreSpell,196,508,193,CanRename.Contains(Id)?TEXT("Restore name"):TEXT("Restore request"));
            Btn(RemoveSpell,399,508,w-399,RemoveId==Id?TEXT("Confirm removal"):TEXT("Remove"));
        }
    }
    FString Status=WorkshopMessage;
    if(StudioJobs.IsValidIndex(Selected-ResultSlot)){
        auto Error=WorkshopField(StudioJobs[Selected-ResultSlot],TEXT("error"));
        if(!Error.IsEmpty())Status=Error;
    }
    if(FPlatformTime::Seconds()<NoticeEnd)Status=TEXT("OpenAi lobotomized your original request due to copyright infringement (ironic)");
    Line(577,Status.IsEmpty()?TEXT("Up to three requests at once. Edits stay private until accepted."):Status,BlueArt);
    button(Back,x,y+619,w,55,TEXT("Saved spells"));
}
