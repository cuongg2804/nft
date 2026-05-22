(function () {
  const walletInputs = document.querySelectorAll("[data-wallet-input]");
  const walletLabels = document.querySelectorAll("[data-wallet-label]");
  const walletLinks = document.querySelectorAll("[data-wallet-link]");
  const connectButtons = document.querySelectorAll("[data-wallet-connect]");
  const storedWallet = localStorage.getItem("ticketWalletAddress") || "";

  function showToast(message, type) {
    if (typeof Toastify !== "function") {
      console.log(`[${type || "info"}] ${message}`);
      return;
    }

    Toastify({
      text: message,
      duration: 3200,
      close: true,
      gravity: "top",
      position: "right",
      backgroundColor: type === "error" ? "#ef4444" : "#16a34a",
    }).showToast();
  }

  function shortWallet(address) {
    if (!address) return "Chua ket noi";
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  }

  function updateWalletLinks(address) {
    walletLinks.forEach((link) => {
      const url = new URL(link.href, window.location.origin);
      if (address) url.searchParams.set("wallet", address);
      link.href = `${url.pathname}${url.search}${url.hash}`;
    });
  }

  function syncWallet(address) {
    walletInputs.forEach((input) => {
      input.value = address;
    });
    walletLabels.forEach((label) => {
      label.textContent = shortWallet(address);
      label.title = address;
    });
    updateWalletLinks(address);
  }

  async function connectWallet() {
    try {
      if (!window.ethereum) {
        showToast("Trinh duyet chua cai MetaMask.", "error");
        return null;
      }

      const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
      const account = accounts && accounts[0] ? accounts[0] : "";
      localStorage.setItem("ticketWalletAddress", account);
      syncWallet(account);
      showToast("Ket noi vi thanh cong.", "success");

      return {
        isConnected: Boolean(account),
        address: account,
      };
    } catch (_error) {
      showToast("Khong the ket noi vi.", "error");
      return null;
    }
  }

  function ethersReady() {
    return Boolean(window.ethers && window.ethereum && window.TICKET_CONTRACT_ADDRESS && window.TICKET_CONTRACT_ABI);
  }

  async function getTicketContract() {
    if (!ethersReady()) {
      throw new Error("Thieu MetaMask, ethers.js hoac contract address.");
    }

    await connectWallet();
    const provider = new window.ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    return new window.ethers.Contract(window.TICKET_CONTRACT_ADDRESS, window.TICKET_CONTRACT_ABI, signer);
  }

  function setButtonLoading(button, isLoading, text) {
    if (!button) return;
    if (isLoading) {
      button.disabled = true;
      button.dataset.originalText = button.textContent || "";
      button.textContent = text || "Dang xu ly...";
      return;
    }

    button.disabled = false;
    button.textContent = button.dataset.originalText || button.textContent || "";
  }

  function extractMintedTokenId(contract, receipt) {
    for (const log of receipt.logs || []) {
      try {
        const parsed = contract.interface.parseLog(log);
        if (parsed && parsed.name === "TicketMinted" && parsed.args.tokenId !== undefined) return parsed.args.tokenId.toString();
        if (parsed && parsed.name === "Transfer" && parsed.args.tokenId !== undefined) return parsed.args.tokenId.toString();
      } catch (_error) {
        // Ignore logs from other contracts.
      }
    }

    const transferTopic = window.ethers.id("Transfer(address,address,uint256)");
    for (const log of receipt.logs || []) {
      if (log.topics?.[0] !== transferTopic || !log.topics[3]) continue;
      return window.ethers.toBigInt(log.topics[3]).toString();
    }

    return "";
  }

  async function prepareTicketMetadata(form) {
    showToast("Dang upload anh va metadata len IPFS...", "success");
    const response = await fetch("/admin/tickets/prepare-metadata", {
      method: "POST",
      body: new FormData(form),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || "Upload IPFS that bai.");
    }

    const imageCIDInput = form.querySelector("[data-image-cid]");
    const imageURIInput = form.querySelector("[data-image-uri]");
    const metadataCIDInput = form.querySelector("[data-metadata-cid]");
    const metadataURIInput = form.querySelector("[data-metadata-uri]");

    if (imageCIDInput) imageCIDInput.value = data.imageCID || "";
    if (imageURIInput) imageURIInput.value = data.imageURI || "";
    if (metadataCIDInput) metadataCIDInput.value = data.metadataCID || "";
    if (metadataURIInput) metadataURIInput.value = data.tokenURI || data.metadataURI || "";

    if (!metadataURIInput?.value) {
      throw new Error("Pinata khong tra ve metadata URI.");
    }

    showToast("Upload IPFS thanh cong.", "success");
    return metadataURIInput.value;
  }

  async function runMint(form) {
    const metadataInput = form.querySelector("[data-metadata-uri]");
    const metadataURI = metadataInput?.value?.trim() || await prepareTicketMetadata(form);
    const contract = await getTicketContract();
    const wallet = form.querySelector("[name='walletAddress']")?.value || localStorage.getItem("ticketWalletAddress") || "";
    if (!metadataURI) {
      throw new Error("Can nhap Metadata URI de mint NFT len blockchain.");
    }

    let expectedTokenId = "";
    try {
      const tokenId = await contract.mintTicket.staticCall(wallet, metadataURI);
      expectedTokenId = tokenId.toString();
    } catch (_error) {
      // Some contracts cannot predict the return value with staticCall; the receipt is authoritative.
    }

    showToast("Dang gui giao dich mint NFT...", "success");
    const tx = await contract.mintTicket(wallet, metadataURI);
    const receipt = await tx.wait();
    const tokenId = extractMintedTokenId(contract, receipt) || expectedTokenId;
    if (!/^\d+$/.test(tokenId)) {
      throw new Error("Mint on-chain da xong nhung khong doc duoc tokenId so tu receipt.");
    }

    const tokenInput = form.querySelector("[data-blockchain-token-id]");
    const txInput = form.querySelector("[data-blockchain-tx-hash]");
    if (tokenInput) tokenInput.value = tokenId;
    if (txInput) txInput.value = receipt.hash || tx.hash || "";
    const imageInput = form.querySelector("[data-image-input]");
    if (imageInput) imageInput.disabled = true;
    showToast(`Mint thanh cong token #${tokenId || "unknown"}.`, "success");
  }

  function numericTokenId(form) {
    const tokenId = form.dataset.tokenId || "";
    if (!/^\d+$/.test(tokenId)) {
      throw new Error("Ve nay chua co tokenId on-chain dang so.");
    }
    return tokenId;
  }

  function setTxHash(form, hash) {
    const txInput = form.querySelector("[data-blockchain-tx-hash]");
    if (txInput) txInput.value = hash || "";
  }

  async function runTransfer(form) {
    const tokenId = numericTokenId(form);
    const toWallet = form.querySelector("[data-transfer-to]")?.value?.trim() || "";
    if (!/^0x[a-fA-F0-9]{40}$/.test(toWallet)) {
      throw new Error("Dia chi vi nhan khong hop le.");
    }

    const contract = await getTicketContract();
    const signerAddress = await contract.runner.getAddress();
    const currentOwner = await contract.ownerOf(tokenId);
    if (currentOwner.toLowerCase() !== signerAddress.toLowerCase()) {
      throw new Error("Chi vi dang so huu NFT moi co quyen transfer ve nay.");
    }

    showToast("Dang transfer NFT tren blockchain...", "success");
    const tx = await contract["safeTransferFrom(address,address,uint256)"](signerAddress, toWallet, tokenId);
    const receipt = await tx.wait();
    setTxHash(form, receipt.hash || tx.hash || "");
    showToast("Transfer on-chain thanh cong.", "success");
  }

  async function checkOwnerOf(button) {
    const tokenId = button.dataset.tokenId || "";
    if (!/^\d+$/.test(tokenId)) {
      throw new Error("TokenId khong hop le.");
    }

    const contract = await getTicketContract();
    const owner = await contract.ownerOf(tokenId);
    const dbOwner = button.dataset.dbOwner || "";
    const warning = document.querySelector("[data-owner-warning]");
    if (warning) {
      const differs = Boolean(dbOwner && owner.toLowerCase() !== dbOwner.toLowerCase());
      warning.classList.toggle("hidden", !differs);
    }
    showToast(`ownerOf(${tokenId}): ${shortWallet(owner)}`, "success");
  }

  window.connectWallet = connectWallet;
  syncWallet(storedWallet || walletInputs[0]?.value || "");
  connectButtons.forEach((button) => button.addEventListener("click", connectWallet));
  document.querySelectorAll("[data-prepare-ipfs]").forEach((button) => {
    button.addEventListener("click", async () => {
      const form = button.closest("form");
      if (!form) return;

      try {
        setButtonLoading(button, true, "Dang upload IPFS...");
        await prepareTicketMetadata(form);
      } catch (error) {
        console.error(error);
        showToast(error.message || "Upload IPFS that bai.", "error");
      } finally {
        setButtonLoading(button, false);
      }
    });
  });
  document.querySelectorAll("[data-owner-check]").forEach((button) => {
    button.addEventListener("click", async () => {
      try {
        await checkOwnerOf(button);
      } catch (error) {
        console.error(error);
        showToast(error.message || "Khong the kiem tra ownerOf.", "error");
      }
    });
  });

  document.querySelectorAll("form").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      const mintOnChain = form.querySelector("[data-mint-onchain]");
      const shouldMintOnChain = Boolean(mintOnChain && mintOnChain.checked);
      const contractAction = form.dataset.contractAction || (shouldMintOnChain ? "mint" : "");
      if (!contractAction) return;

      event.preventDefault();
      const button = form.querySelector("[data-action-button]");

      try {
        setButtonLoading(button, true, "Dang ky vi...");
        if (contractAction === "mint") await runMint(form);
        if (contractAction === "transfer") await runTransfer(form);
        setButtonLoading(button, true, "Dang luu...");
        form.submit();
      } catch (error) {
        console.error(error);
        showToast(error.message || "Giao dich blockchain that bai.", "error");
        setButtonLoading(button, false);
      }
    });
  });

  document.querySelectorAll("[data-action-button]").forEach((button) => {
    const form = button.closest("form");
    if (!form || form.dataset.contractAction) return;
    form.addEventListener("submit", () => {
      setButtonLoading(button, true, "Dang xu ly...");
    });
  });

  const imageInput = document.querySelector("[data-image-input]");
  const imagePreview = document.querySelector("[data-image-preview]");

  if (imageInput && imagePreview) {
    imageInput.addEventListener("change", () => {
      const file = imageInput.files && imageInput.files[0];
      const fileName = document.querySelector("[data-image-file-name]");
      if (!file) {
        imagePreview.removeAttribute("src");
        if (fileName) fileName.textContent = "Chua chon file anh.";
        return;
      }
      imagePreview.src = URL.createObjectURL(file);
      if (fileName) fileName.textContent = file.name;
    });
  }

  const previewMap = [
    ["[data-preview-name]", "[data-preview-name-text]", "Ten su kien"],
    ["[data-preview-description]", "[data-preview-description-text]", "Mo ta ve NFT se hien thi tai day."],
    ["[data-preview-location]", "[data-preview-location-text]", "Dia diem"],
    ["[data-preview-type]", "[data-preview-type-text]", "Loai ve"],
    ["[data-preview-price]", "[data-preview-price-text]", "0"],
  ];

  previewMap.forEach(([inputSelector, outputSelector, fallback]) => {
    const input = document.querySelector(inputSelector);
    const output = document.querySelector(outputSelector);
    if (!input || !output) return;

    input.addEventListener("input", () => {
      output.textContent = input.value || fallback;
    });
  });

  const dateInput = document.querySelector("[data-preview-date]");
  const dateOutput = document.querySelector("[data-preview-date-text]");
  if (dateInput && dateOutput) {
    dateInput.addEventListener("input", () => {
      if (!dateInput.value) {
        dateOutput.textContent = "Ngay gio su kien";
        return;
      }

      dateOutput.textContent = new Intl.DateTimeFormat("vi-VN", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(dateInput.value));
    });
  }
})();
