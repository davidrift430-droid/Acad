# Elemental God — Android (APK)

`ElementalGod.apk` é o jogo empacotado como app Android (7.0 ou mais novo). Ele roda totalmente offline, sem anúncios e sem permissões especiais.

## Instalar no celular
1. Copie `ElementalGod.apk` para o celular, ou baixe pelo GitHub (botão "Download raw file").
2. Toque no arquivo e permita "Instalar apps desconhecidos" para o navegador ou gerenciador de arquivos.
3. Abra **Elemental God** pela tela inicial.

- O botão **Voltar** fecha janelas e revelações. Se não houver nenhuma aberta, sai do jogo.
- **Exportar** progresso grava um `.json` na pasta Downloads; **Importar** abre o seletor de arquivos.

## Gerar o APK de novo (depois de alterar ../alquimia)
Requisitos: JDK 17+ e Android SDK com `platforms;android-34` e `build-tools;34.0.0` (variável `ANDROID_HOME`).
```bash
./build.sh
```
O script cria `elementalgod.keystore` na primeira vez (fora do git). Guarde esse arquivo: para atualizar o app sem desinstalar, o APK precisa ser assinado com a mesma chave.
