// Verificador de compilacao LemonScript (apenas compila, nao executa).
// Registra as funcoes nativas a partir de scripts/_reference/cpp_core_functions.lemon
// (gerado pelo proprio motor) como "stubs" e compila: scripts base + modulos de mods,
// exatamente na mesma ordem que o LemonScriptProgram do Oxygen faz.
#define RMX_LIB
#include "lemon/compiler/Compiler.h"
#include "lemon/program/GlobalsLookup.h"
#include "lemon/program/Module.h"
#include "lemon/program/DataType.h"
#include "lemon/program/function/NativeFunction.h"
#include "lemon/runtime/StandardLibrary.h"
#include <fstream>
#include <iostream>
#include <map>
#include <regex>
#include <sstream>

using namespace lemon;

static std::map<std::string, const DataTypeDefinition*> gTypes;

static const DataTypeDefinition* typeByName(const std::string& n)
{
	auto it = gTypes.find(n);
	if (it == gTypes.end()) { std::cerr << "Tipo desconhecido: " << n << "\n"; return &PredefinedDataTypes::ANY; }
	return it->second;
}

class StubWrapper : public NativeFunction::FunctionWrapper
{
public:
	const DataTypeDefinition* mRet;
	std::vector<const DataTypeDefinition*> mParams;
	void execute(const NativeFunction::Context) const override {}
	const DataTypeDefinition* getReturnType() const override { return mRet; }
	std::vector<const DataTypeDefinition*> getParameterTypes() const override { return mParams; }
};

// addCustomDataType devolve referência nas versões novas e ponteiro nas antigas (ex.: 26.03.28 estável)
template<typename T> static const DataTypeDefinition* comoPonteiro(T* p) { return p; }
template<typename T> static const DataTypeDefinition* comoPonteiro(T& r) { return &r; }

#ifndef LEMONCHECK_GAMEAPP
	#define LEMONCHECK_GAMEAPP 0x26081500
#endif

static std::string trim(const std::string& s)
{
	size_t a = s.find_first_not_of(" \t\r\n"), b = s.find_last_not_of(" \t\r\n");
	return (a == std::string::npos) ? "" : s.substr(a, b - a + 1);
}

int main(int argc, char** argv)
{
	INIT_RMX;
	if (argc < 3) { std::cerr << "uso: lemoncheck <cpp_core_functions.lemon> <base main.lemon> [mod main.lemon ...]\n"; return 2; }

	gTypes["void"] = &PredefinedDataTypes::VOID;   gTypes["any"] = &PredefinedDataTypes::ANY;
	gTypes["bool"] = &PredefinedDataTypes::BOOL;   gTypes["u8"] = &PredefinedDataTypes::UINT_8;
	gTypes["u16"] = &PredefinedDataTypes::UINT_16; gTypes["u32"] = &PredefinedDataTypes::UINT_32;
	gTypes["u64"] = &PredefinedDataTypes::UINT_64; gTypes["s8"] = &PredefinedDataTypes::INT_8;
	gTypes["s16"] = &PredefinedDataTypes::INT_16;  gTypes["s32"] = &PredefinedDataTypes::INT_32;
	gTypes["s64"] = &PredefinedDataTypes::INT_64;  gTypes["float"] = &PredefinedDataTypes::FLOAT;
	gTypes["double"] = &PredefinedDataTypes::DOUBLE; gTypes["string"] = &PredefinedDataTypes::STRING;

	GlobalsLookup coreLookup;

	// Modulo LemonCore (biblioteca padrao)
	Module lemonCore("LemonCore");
	lemonCore.startCompiling(coreLookup);
	StandardLibrary::registerBindings(lemonCore);
	lemonCore.addPreprocessorDefinition("STANDALONE", 1);
	lemonCore.addPreprocessorDefinition("GAMEAPP", LEMONCHECK_GAMEAPP);
	coreLookup.addDefinitionsFromModule(lemonCore);

	// Modulo OxygenCore (bindings do motor), a partir do dump de referencia
	Module oxyCore("OxygenCore");
	oxyCore.startCompiling(coreLookup);
	{
		gTypes["SpriteHandle"] = comoPonteiro(oxyCore.addCustomDataType("SpriteHandle", BaseType::UINT_32));
		gTypes["AudioInstance"] = comoPonteiro(oxyCore.addCustomDataType("AudioInstance", BaseType::UINT_32));
		gTypes["JsonReader"] = comoPonteiro(oxyCore.addCustomDataType("JsonReader", BaseType::UINT_64));

		const char* regs[16] = { "D0","D1","D2","D3","D4","D5","D6","D7","A0","A1","A2","A3","A4","A5","A6","A7" };
		static int64 dummy[16];
		for (int i = 0; i < 16; ++i)
		{
			std::string r = regs[i];
			auto acc = [i]() { return &dummy[i]; };
			oxyCore.addExternalVariable(r, &PredefinedDataTypes::UINT_32, acc);
			oxyCore.addExternalVariable(r + ".u8", &PredefinedDataTypes::UINT_8, acc);
			oxyCore.addExternalVariable(r + ".s8", &PredefinedDataTypes::INT_8, acc);
			oxyCore.addExternalVariable(r + ".u16", &PredefinedDataTypes::UINT_16, acc);
			oxyCore.addExternalVariable(r + ".s16", &PredefinedDataTypes::INT_16, acc);
			oxyCore.addExternalVariable(r + ".u32", &PredefinedDataTypes::UINT_32, acc);
			oxyCore.addExternalVariable(r + ".s32", &PredefinedDataTypes::INT_32, acc);
		}

		oxyCore.addUserDefinedVariable("Log", &PredefinedDataTypes::ANY);
		oxyCore.addUserDefinedVariable("LogDec", &PredefinedDataTypes::ANY);
		for (int i = 0; i < 10; ++i)
			oxyCore.addUserDefinedVariable("Key" + std::to_string(i), &PredefinedDataTypes::UINT_8);

		std::ifstream in(argv[1]);
		std::string line;
		bool inLemonCore = false;
		int count = 0;
		const std::regex reFunc(R"(^declare function\s+(\S+)\s+([A-Za-z0-9_.]+)(?::([A-Za-z0-9_.]+))?\s*\((.*)\)\s*$)");
		const std::regex reConst(R"(^declare constant\s+(\S+)\s+([A-Za-z0-9_.]+)\s*=\s*(\S+)\s*$)");
		std::set<std::string> seenConst;
		while (std::getline(in, line))
		{
			line = trim(line);
			if (line.find("=== Module 'LemonCore'") != std::string::npos) { inLemonCore = true; continue; }
			if (line.find("=== Module") != std::string::npos) { inLemonCore = false; continue; }
			if (inLemonCore) continue;
			std::smatch m;
			if (std::regex_match(line, m, reFunc))
			{
				StubWrapper* w = new StubWrapper();
				w->mRet = typeByName(m[1]);
				if (m[3].matched)
					w->mParams.push_back(typeByName(m[2]));	// Metodos recebem o objeto como 1o parametro
				std::string params = m[4];
				std::stringstream ss(params);
				std::string p;
				while (std::getline(ss, p, ','))
				{
					p = trim(p);
					if (p.empty()) continue;
					std::string t = p.substr(0, p.find(' '));
					w->mParams.push_back(typeByName(t));
				}
				if (m[3].matched)
					oxyCore.addNativeMethod(std::string(m[2]), std::string(m[3]), *w);
				else
					oxyCore.addNativeFunction(std::string(m[2]), *w);
				++count;
			}
			else if (std::regex_match(line, m, reConst))
			{
				if (seenConst.count(m[2])) continue;
				seenConst.insert(m[2]);
				const DataTypeDefinition* t = typeByName(m[1]);
				std::string v = m[3];
				AnyBaseValue val;
				if (t == &PredefinedDataTypes::FLOAT) val.set((float)std::stod(v));
				else if (t == &PredefinedDataTypes::DOUBLE) val.set((double)std::stod(v));
				else val.set((uint64)std::stoull(v, nullptr, 0));
				oxyCore.addConstant(std::string(m[2]), t, val);
			}
		}
		std::cout << "Funcoes nativas registradas: " << count << "\n";
	}
	coreLookup.addDefinitionsFromModule(oxyCore);

	// Scripts base do jogo
	GlobalsLookup lookup = coreLookup;
	std::vector<Module*> modules;
	int errors = 0;
	for (int a = 2; a < argc; ++a)
	{
		Module* module = new Module(a == 2 ? "main" : ("mod" + std::to_string(a)));
		if (!modules.empty())
			lookup.addDefinitionsFromModule(*modules.back());
		CompileOptions options;
		Compiler compiler(*module, lookup, options);
		const std::wstring fn = String(argv[a]).toWString().toStdWString();
		const bool ok = compiler.loadScript(fn);
		if (!ok || !compiler.getErrors().empty())
		{
			for (const Compiler::ErrorMessage& e : compiler.getErrors())
			{
				std::string file = e.mSourceFileInfo ? WString(e.mSourceFileInfo->mFilename).toStdString() : "?";
				std::cout << "ERRO em " << argv[a] << " -> " << file << ":" << e.mError.mLineNumber << ": " << e.mMessage << "\n";
				++errors;
			}
			if (errors == 0) { std::cout << "ERRO (sem mensagem) em " << argv[a] << "\n"; ++errors; }
			break;
		}
		std::cout << "OK: " << argv[a] << " (" << module->getScriptFunctions().size() << " funcoes)\n";
		modules.push_back(module);
	}
	return errors ? 1 : 0;
}
