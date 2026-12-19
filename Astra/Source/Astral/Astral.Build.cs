using UnrealBuildTool;
using System.IO;
public class Astral : ModuleRules
{
    public Astral(ReadOnlyTargetRules target) : base(target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new[] {"Core","SlateCore","CoreUObject","Engine","InputCore","ProceduralMeshComponent","RenderCore","MeshConversion","MeshDescription","StaticMeshDescription","WebSockets","HTTP","Json","JsonUtilities"});
        PrivateIncludePaths.Add(Path.GetFullPath(Path.Combine(ModuleDirectory,"../../../Source/Nightward")));
        RuntimeDependencies.Add("$(ProjectDir)/Content/AstraData/...",StagedFileType.UFS);
    }
}
