import { FiUpload, FiTrash } from "react-icons/fi";
import { Container } from "../../../components/container";
import { DashboardHeader } from "../../../components/panelheader";

import { useForm } from "react-hook-form";
import { Input } from "../../../components/input";
import { file, z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState, type ChangeEvent, useContext } from "react";
import { AuthContext } from "../../../contexts";
import { db } from "../../../services/firebaseConnection";
import { addDoc, collection } from "firebase/firestore";

const schema = z.object({
  name: z.string().nonempty("O campo nome é obrigatório"),
  model: z.string().nonempty("O campo modelo é obrigatório"),
  year: z.string().nonempty("O campo ano do carro é obrigatório"),
  km: z.string().nonempty("O campo KM é obrigatório"),
  price: z.string().nonempty("O campo preço é obrigatóro."),
  city: z.string().nonempty("O campo cidade é obrigatório."),
  whatsapp: z
    .string()
    .min(1, "O campo telefone é obrigatório")
    .refine((value) => /^(\d{11,12})$/.test(value), {
      message: "Número de telefone inválido!",
    }),
  description: z.string().nonempty("O campo descrição é obrigatório"),
});

type FormData = z.infer<typeof schema>;

interface ImageItemProps {
  id: string;
  uid: string;
  name: string;
  previewUrl: string;
  url: string;
}

export function New() {
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    mode: "onChange",
  });

  const { user } = useContext(AuthContext);
  const [carImages, setCarImages] = useState<ImageItemProps[]>([]);

  function onsubmit(data: FormData) {
    if (carImages.length === 0) {
      alert(
        "Não é possível criar um anúncio sem imagem. Por favor, cadastre uma imagem!!!",
      );
      return;
    }

    const carListImages = carImages.map((car) => {
      return {
        uid: car.uid,
        name: car.name,
        url: car.url,
      };
    });

    // Cadastrando no banco
    addDoc(collection(db, "cars"), {
      name: data.name,
      model: data.model,
      year: data.year,
      km: data.km,
      price: data.price,
      city: data.city,
      whatsapp: data.whatsapp,
      created: new Date(),
      owner: user?.name,
      uid: user?.uid,
      images: carListImages,
    })
      .then(() => {
        reset();
        setCarImages([]);
        console.log("Cadastrado com sucesso");
      })
      .catch((error) => {
        console.error("Ocorreu um erro ao cadastrar no banco " + error);
      });
    console.log(data);
  }

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files[0]) {
      const image = e.target.files[0];

      if (image.type === "image/jpeg" || image.type === "image/png") {
        await handleUpload(image);
      } else {
        alert("Envie uma imagem jpeg ou png!!!");
        return;
      }
    }
  }

  // Enviar a imagem para o Claudnary
  async function handleUpload(image: File) {
    const cloudName = "akrtezsm";
    const uploadPreset = "maewhmvd";

    const formData = new FormData();
    formData.append("file", image);
    formData.append("upload_preset", uploadPreset);

    let currentUid;

    if (user?.uid) {
      currentUid = user?.uid;
    } else {
      return;
    }

    try {
      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
        {
          method: "POST",
          body: formData,
        },
      );

      const data = await response.json();
      console.log(data);
      if (data.secure_url && data.asset_id) {
        const imageItem = {
          id: data.public_id,
          name: data.asset_id,
          uid: currentUid,
          previewUrl: URL.createObjectURL(image),
          url: data.secure_url,
        };
        setCarImages((images) => [...images, imageItem]);
      } else {
        throw new Error("Erro ao fazer upload para o Cloudinary");
      }
    } catch (error) {
      console.error("Erro no upload: " + error);
      alert("Não foi possível enviar a imagem.");
      return null;
    }
  }

  function handleDelete(item: ImageItemProps) {
    // Libera a memória usada pelo preview local
    URL.revokeObjectURL(item.previewUrl);

    try {
      const imageFilter = carImages.filter((imgPrev) => imgPrev.id !== item.id);
      setCarImages(imageFilter);
    } catch (error) {
      console.error("Ocorreu um erro ao deletar uma imagem" + error);
    }
  }

  return (
    <Container>
      <DashboardHeader />
      <div className="w-full bg-white p-3 rounded-lg flex flex-col sm:flex-row items-center gap-2">
        <button className="border-2 w-48 flex items-center rounded-lg justify-center cursor-pointer border-gray-600 h-32 md:w-48">
          <div className="absolute cursor-pointer">
            <FiUpload size={30} color="#000" />
          </div>
          <div className="cursor-pointer">
            <input
              className="opacity-0 cursor-pointer"
              type="file"
              accept="image/*"
              onChange={handleFile}
            />
          </div>
        </button>

        {carImages.map((item) => (
          <div
            key={item.name}
            className="w-full h-32 flex items-center justify-center relative"
          >
            <button className="absolute" onClick={() => handleDelete(item)}>
              <FiTrash size={28} color="#FFF" className="cursor-pointer" />
            </button>
            <img
              src={item.previewUrl}
              className="rounded-lg w-full h-32 object-cover"
              alt="Foto do carro"
            />
          </div>
        ))}
      </div>
      <div className="w-full bg-white p-3 rounded-lg flex flex-col sm:flex-row items-center gap-2 mt-2">
        <form className="w-full" onSubmit={handleSubmit(onsubmit)}>
          <div className="mb-3">
            <p className="mb-2 font-medium">Nome do carro</p>
            <Input
              type="text"
              register={register}
              name="name"
              error={errors.name?.message}
              placeholder="Ex: Onix 1.0..."
            />
          </div>

          <div className="mb-3">
            <p className="mb-2 font-medium">Modelo do carro</p>
            <Input
              type="text"
              register={register}
              name="model"
              error={errors.model?.message}
              placeholder="1.8 Flex Manual"
            />
          </div>

          <div className="flex w-full mb-3 flex-row items-center gap-4">
            <div className="w-full">
              <p className="mb-2 font-medium">Ano do carro</p>
              <Input
                type="text"
                register={register}
                name="year"
                error={errors.year?.message}
                placeholder="Ex: 2016/2016..."
              />
            </div>

            <div className="w-full">
              <p className="mb-2 font-medium">KM rodados</p>
              <Input
                type="text"
                register={register}
                name="km"
                error={errors.km?.message}
                placeholder="Ex: 168.789"
              />
            </div>
          </div>

          <div className="flex w-full mb-3 flex-row items-center gap-4">
            <div className="w-full">
              <p className="mb-2 font-medium">Telefone/ WhatssApp</p>
              <Input
                type="text"
                register={register}
                name="whatsapp"
                error={errors.whatsapp?.message}
                placeholder="Ex: 11976243698..."
              />
            </div>

            <div className="w-full">
              <p className="mb-2 font-medium">Cidade</p>
              <Input
                type="text"
                register={register}
                name="city"
                error={errors.city?.message}
                placeholder="Ex: São Paulo - SP..."
              />
            </div>
          </div>

          <div className="mb-3">
            <p className="mb-2 font-medium">Preço</p>
            <Input
              type="text"
              register={register}
              name="price"
              error={errors.price?.message}
              placeholder="Ex: R$35.900..."
            />
          </div>

          <div className="mb-3">
            <p className="mb-2 font-medium">Descrição</p>

            <textarea
              className="border-2 w-full rounded-md h-24 px-2"
              {...register("description")}
              name="description"
              id="description"
              placeholder="Digite a descrição sobre o carro..."
            />
            {errors.description && (
              <p className="mb-1 text-red-500">{errors.description.message}</p>
            )}
          </div>
          <button
            type="submit"
            className="w-full rounded-md bg-zinc-900 text-white font-medium h-10 cursor-pointer"
          >
            Cadastrar
          </button>
        </form>
      </div>
    </Container>
  );
}
