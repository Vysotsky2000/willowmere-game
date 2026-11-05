# Upload Willowmere to Bitbucket from Android

Only use this if the Bitbucket workspace is `willowm` and the existing repository is **`willowm.bitbucket.io`**. The script does not create, delete, or overwrite a ChatGPT Site.

## 1. Install Termux

Install the legitimate Termux terminal from F-Droid: https://f-droid.org/packages/com.termux/

## 2. Download this package

Save `Willowmere-v82-Bitbucket-Ready.zip` to your Android **Downloads** folder. It has the playable static site, all original v82 files, and the upload script.

## 3. Create a Bitbucket API token

Open https://id.atlassian.com/manage-profile/security/api-tokens and create an API token with Bitbucket scopes **`read:repository:bitbucket`** and **`write:repository:bitbucket`**. Save it privately on your device. **Never send it in chat, commit it to the repository, or put it inside a command line URL.**

## 4. Run these commands in Termux

```sh
pkg update -y
pkg install -y git unzip
termux-setup-storage
unzip ~/storage/downloads/Willowmere-v82-Bitbucket-Ready.zip -d ~
cd ~/Willowmere-Bitbucket-Upload
bash upload_android.sh
```

Accept Android's storage permission prompt from `termux-setup-storage`. If the downloaded ZIP has a suffix such as `(1)`, use the actual filename in the `unzip` command.

The script first **clones the existing repository** and checks whether there are already game files. It stops rather than overwrite a newer game. It then copies the v82 package, commits it, and pushes to Bitbucket. It never force-pushes. At the `Password for ...` prompt, paste the **API token**, not your Atlassian password. Your typing may be invisible, which is normal.

If the command fails because of your network/VPN or an account permission issue, nothing is published until `git push` succeeds. Don't repeat it blindly; send the error message (without any tokens) to your assistant.

## 5. Check the website

Open https://willowm.bitbucket.io and wait a few minutes if the host is caching an older version. Test on your phone: the village, combat, the healer's house, music and save/load. The source is also visible at https://bitbucket.org/willowm/willowm.bitbucket.io.

**Note:** Browser saves on the original ChatGPT Site stay on that domain and are not moved automatically.
